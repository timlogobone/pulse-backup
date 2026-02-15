import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface Integration {
  id: string;
  account_id: string;
  provider: string;
  status: string;
  sync_from_date: string | null;
  initial_sync_complete: boolean;
  last_backfill_date: string | null;
  incremental_sync_days: number;
  auto_sync_frequency: number; // 15, 30, 60 minutes or 0 = disabled
  last_sync_at: string | null;
}

// Map provider to sync function name
function getSyncFunctionUrl(provider: string): string {
  const functionNames: Record<string, string> = {
    wbuy: "sync-wbuy",
    ga4: "sync-ga4",
    google_ads: "sync-google_ads",
    meta_ads: "sync-meta-ads",
    magazord: "sync-magazord",
    bagy: "sync-bagy",
  };
  
  const functionName = functionNames[provider];
  if (!functionName) {
    throw new Error(`Unsupported provider: ${provider}`);
  }
  
  return `${SUPABASE_URL}/functions/v1/${functionName}`;
}
// Get chunk size based on provider
// WBUY: 14 days (rate limit of 100 req/min)
// GA4: 30 days (reduced to avoid CPU time exceeded errors)
// Google Ads: 90 days (API supports larger periods)
// Meta Ads: 14 days (reduced to prevent timeouts with regional breakdown)
function getChunkSizeByProvider(provider: string): number {
  switch (provider) {
    case "wbuy":
      return 14;     // Keep 14 days due to API rate limits
    case "ga4":
      return 30;     // Reduced from 90 to avoid CPU time exceeded
    case "google_ads":
      return 90;     // 90 days per chunk - API supports large periods
    case "meta_ads":
      return 14;     // Reduced from 90 to prevent timeouts with regional data
    case "magazord":
      return 30;     // 30 days per chunk - no known rate limit issues
    case "bagy":
      return 30;     // 30 days per chunk
    default:
      return 14;
  }
}

// Create chunks for backfill
function createBackfillChunks(
  startDate: string, 
  endDate: string, 
  chunkDays: number = 14
): { date_from: string; date_to: string }[] {
  const chunks: { date_from: string; date_to: string }[] = [];
  let currentStart = new Date(startDate);
  const end = new Date(endDate);

  while (currentStart <= end) {
    const chunkEnd = new Date(currentStart);
    chunkEnd.setDate(chunkEnd.getDate() + chunkDays - 1);
    
    if (chunkEnd > end) {
      chunkEnd.setTime(end.getTime());
    }

    chunks.push({
      date_from: currentStart.toISOString().split("T")[0],
      date_to: chunkEnd.toISOString().split("T")[0],
    });

    currentStart = new Date(chunkEnd);
    currentStart.setDate(currentStart.getDate() + 1);
  }

  return chunks;
}

// Format date as YYYY-MM-DD
function formatDate(date: Date): string {
  return date.toISOString().split("T")[0];
}

// Get today's date string
function getToday(): string {
  return formatDate(new Date());
}

// Get date N days ago
function getDaysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return formatDate(date);
}

// Build a set of dates that have already been synced (from completed jobs)
async function getSyncedDatesSet(
  supabaseAdmin: any,
  accountId: string,
  provider: string
): Promise<Set<string>> {
  const syncedDates = new Set<string>();
  
  const { data: completedJobs, error } = await supabaseAdmin
    .from("sync_queue")
    .select("date_from, date_to")
    .eq("account_id", accountId)
    .eq("provider", provider)
    .eq("status", "completed")
    .order("date_from", { ascending: true });

  if (error) {
    console.error("Error fetching completed jobs:", error.message);
    return syncedDates;
  }

  for (const job of completedJobs || []) {
    const start = new Date(job.date_from);
    const end = new Date(job.date_to);
    while (start <= end) {
      syncedDates.add(formatDate(start));
      start.setDate(start.getDate() + 1);
    }
  }

  return syncedDates;
}

// Find contiguous date ranges that are missing from the synced dates
function findMissingDateRanges(
  startDate: string,
  endDate: string,
  syncedDates: Set<string>
): { date_from: string; date_to: string }[] {
  const ranges: { date_from: string; date_to: string }[] = [];
  let current = new Date(startDate);
  const end = new Date(endDate);
  
  let rangeStart: Date | null = null;
  
  while (current <= end) {
    const dateStr = formatDate(current);
    
    if (!syncedDates.has(dateStr)) {
      // Date is missing - start or continue range
      if (!rangeStart) {
        rangeStart = new Date(current);
      }
    } else {
      // Date is synced - close current range if any
      if (rangeStart) {
        const rangeEnd = new Date(current);
        rangeEnd.setDate(rangeEnd.getDate() - 1);
        ranges.push({
          date_from: formatDate(rangeStart),
          date_to: formatDate(rangeEnd),
        });
        rangeStart = null;
      }
    }
    
    current.setDate(current.getDate() + 1);
  }
  
  // Close final range if still open
  if (rangeStart) {
    ranges.push({
      date_from: formatDate(rangeStart),
      date_to: endDate,
    });
  }
  
  return ranges;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  console.log("=== SYNC-CRON-UNIVERSAL STARTED ===");
  console.log("Time:", new Date().toISOString());

  // Parse request body for mode and optional account filter
  let mode = "all"; // "all" | "backfill" | "incremental"
  let filterAccountId: string | null = null;
  try {
    const body = await req.json();
    mode = body.mode || "all";
    filterAccountId = body.accountId || null;
  } catch {
    // No body, use default mode "all"
  }

  console.log("Mode:", mode);
  if (filterAccountId) {
    console.log("Filtering by account:", filterAccountId);
  }

  try {
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Fetch connected integrations (optionally filtered by account)
    let query = supabaseAdmin
      .from("account_integrations")
      .select("id, account_id, provider, status, sync_from_date, initial_sync_complete, last_backfill_date, incremental_sync_days, auto_sync_frequency, last_sync_at")
      .eq("status", "connected");

    if (filterAccountId) {
      query = query.eq("account_id", filterAccountId);
    }

    const { data: integrations, error: fetchError } = await query;

    if (fetchError) {
      throw new Error(`Failed to fetch integrations: ${fetchError.message}`);
    }

    if (!integrations || integrations.length === 0) {
      console.log("No connected integrations found");
      return new Response(
        JSON.stringify({ success: true, message: "No connected integrations", processed: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Found ${integrations.length} connected integrations`);

    const results: {
      provider: string;
      account_id: string;
      action: string;
      success: boolean;
      details?: string;
    }[] = [];

    for (const integration of integrations as Integration[]) {
      const { id: integrationId, account_id, provider, initial_sync_complete, sync_from_date, last_backfill_date, incremental_sync_days, auto_sync_frequency, last_sync_at } = integration;
      
      console.log(`\n--- Processing ${provider} for account ${account_id} ---`);
      console.log(`Initial sync complete: ${initial_sync_complete}`);
      console.log(`Sync from date: ${sync_from_date}`);
      console.log(`Last backfill date: ${last_backfill_date}`);
      console.log(`Auto sync frequency: ${auto_sync_frequency ?? 15} min`);

      try {
        // ============================================
        // BACKFILL MODE: Create queue jobs for historical data
        // ============================================
        if (!initial_sync_complete && (mode === "all" || mode === "backfill")) {
          console.log("Integration needs backfill - checking queue...");
          
          // Check if there are already pending jobs in the queue
          const { data: pendingJobs, error: queueCheckError } = await supabaseAdmin
            .from("sync_queue")
            .select("id, status")
            .eq("account_id", account_id)
            .eq("provider", provider)
            .in("status", ["pending", "processing"]);

          if (queueCheckError) {
            console.error("Error checking queue:", queueCheckError.message);
          }

          if (pendingJobs && pendingJobs.length > 0) {
            console.log(`Already has ${pendingJobs.length} pending jobs, skipping chunk creation`);
            results.push({
              provider,
              account_id,
              action: "backfill_in_progress",
              success: true,
              details: `${pendingJobs.length} jobs in queue`,
            });
          } else {
            // No pending jobs - check what dates are already synced
            const today = getToday();
            let startDate: string;
            
            if (last_backfill_date) {
              // Continue from day after last backfill
              const nextDay = new Date(last_backfill_date);
              nextDay.setDate(nextDay.getDate() + 1);
              startDate = formatDate(nextDay);
            } else if (sync_from_date) {
              // Start from configured sync_from_date
              startDate = sync_from_date;
            } else {
              // Default to ~13 months ago
              startDate = getDaysAgo(395);
            }

            console.log(`Backfill date range: ${startDate} to ${today}`);

            // If start date is after today, backfill is complete
            if (new Date(startDate) > new Date(today)) {
              console.log("Backfill complete! Marking integration as done.");
              await supabaseAdmin
                .from("account_integrations")
                .update({ 
                  initial_sync_complete: true,
                  last_backfill_date: today,
                })
                .eq("id", integrationId);
              
              results.push({
                provider,
                account_id,
                action: "backfill_complete",
                success: true,
                details: "All historical data synced",
              });
            } else {
              // Get already synced dates to avoid duplicates
              const syncedDates = await getSyncedDatesSet(supabaseAdmin, account_id, provider);
              console.log(`Found ${syncedDates.size} days already synced`);
              
              // Find missing date ranges
              const missingRanges = findMissingDateRanges(startDate, today, syncedDates);
              
              if (missingRanges.length === 0) {
                // All dates are already synced!
                console.log("All dates already synced! Marking as complete.");
                await supabaseAdmin
                  .from("account_integrations")
                  .update({ 
                    initial_sync_complete: true,
                    last_backfill_date: today,
                  })
                  .eq("id", integrationId);
                
                results.push({
                  provider,
                  account_id,
                  action: "backfill_complete",
                  success: true,
                  details: "All historical data already synced",
                });
              } else {
              // Create chunks only for missing date ranges (using provider-specific chunk size)
                const chunkSize = getChunkSizeByProvider(provider);
                console.log(`Using chunk size of ${chunkSize} days for ${provider}`);
                
                const allChunks: { date_from: string; date_to: string }[] = [];
                for (const range of missingRanges) {
                  const chunks = createBackfillChunks(range.date_from, range.date_to, chunkSize);
                  allChunks.push(...chunks);
                }
                
                console.log(`Creating ${allChunks.length} backfill chunks for ${missingRanges.length} missing ranges`);

                // Insert chunks into queue with priorities
                const { error: insertError } = await supabaseAdmin
                  .from("sync_queue")
                  .insert(
                    allChunks.map((chunk, index) => ({
                      account_id,
                      provider,
                      date_from: chunk.date_from,
                      date_to: chunk.date_to,
                      status: "pending",
                      priority: allChunks.length - index, // Higher priority for earlier chunks
                    }))
                  );

                if (insertError) {
                  throw new Error(`Failed to queue backfill jobs: ${insertError.message}`);
                }

                console.log(`Successfully queued ${allChunks.length} backfill jobs`);
                
                results.push({
                  provider,
                  account_id,
                  action: "backfill_queued",
                  success: true,
                  details: `${allChunks.length} jobs queued for missing dates`,
                });
              }
            }
          }
        }

        // ============================================
        // INCREMENTAL MODE: Sync recent data directly
        // ============================================
        else if (initial_sync_complete && (mode === "all" || mode === "incremental")) {
          const frequency = auto_sync_frequency ?? 15;
          
          // Check if auto sync is disabled
          if (frequency === 0) {
            console.log("Auto sync disabled for this integration, skipping");
            results.push({
              provider,
              account_id,
              action: "incremental_skip",
              success: true,
              details: "Auto sync disabled",
            });
            continue;
          }

          // Check if enough time has passed since last sync based on frequency
          if (last_sync_at) {
            const lastSyncTime = new Date(last_sync_at).getTime();
            const now = Date.now();
            const minutesSinceLastSync = (now - lastSyncTime) / (1000 * 60);
            
            // If less time has passed than the configured frequency, skip
            if (minutesSinceLastSync < frequency) {
              console.log(`Skipping: only ${Math.round(minutesSinceLastSync)} min since last sync (frequency: ${frequency} min)`);
              results.push({
                provider,
                account_id,
                action: "incremental_skip",
                success: true,
                details: `Next sync in ${Math.round(frequency - minutesSinceLastSync)} min`,
              });
              continue;
            }
          }

          console.log("Running incremental sync");
          
          const days = incremental_sync_days || 3;
          const dateFrom = getDaysAgo(days);
          const dateTo = getToday();

          console.log(`Syncing last ${days} days: ${dateFrom} to ${dateTo}`);

          // Update status to syncing
          await supabaseAdmin
            .from("account_integrations")
            .update({ status: "syncing", updated_at: new Date().toISOString() })
            .eq("id", integrationId);

          try {
            // Call sync function directly
            const syncUrl = getSyncFunctionUrl(provider);
            const response = await fetch(syncUrl, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
              },
              body: JSON.stringify({
                account_id,
                accountId: account_id,
                date_from: dateFrom,
                dateFrom,
                date_to: dateTo,
                dateTo,
                triggeredBy: "cron",
              }),
            });

            if (!response.ok) {
              const errorText = await response.text();
              throw new Error(`Sync failed: ${response.status} - ${errorText.substring(0, 200)}`);
            }

            const syncResult = await response.json();
            console.log(`Incremental sync completed: ${syncResult.records_synced || 0} records`);

            // Update integration status and last_sync_at
            await supabaseAdmin
              .from("account_integrations")
              .update({
                status: "connected",
                last_sync_at: new Date().toISOString(),
                last_error: null,
              })
              .eq("id", integrationId);

            // Log the sync
            await supabaseAdmin.from("sync_logs").insert({
              account_id,
              provider,
              status: "success",
              records_synced: syncResult.records_synced || 0,
              triggered_by: "cron",
              date_range: { from: dateFrom, to: dateTo },
              duration_ms: Date.now() - startTime,
            });

            results.push({
              provider,
              account_id,
              action: "incremental_sync",
              success: true,
              details: `${syncResult.records_synced || 0} records synced`,
            });

          } catch (syncError) {
            const errorMessage = syncError instanceof Error ? syncError.message : String(syncError);
            console.error(`Incremental sync failed:`, errorMessage);

            // Revert status but don't mark as error for cron failures
            await supabaseAdmin
              .from("account_integrations")
              .update({ 
                status: "connected",
                last_error: `Cron sync failed: ${errorMessage}`,
              })
              .eq("id", integrationId);

            results.push({
              provider,
              account_id,
              action: "incremental_sync",
              success: false,
              details: errorMessage,
            });
          }
        } else {
          // Edge case: mode is restricted and integration doesn't match
          console.log("No action needed for this integration in current mode");
          results.push({
            provider,
            account_id,
            action: "no_action",
            success: true,
            details: `Mode: ${mode}, Complete: ${initial_sync_complete}`,
          });
        }

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error(`Error processing ${provider}:`, errorMessage);
        results.push({
          provider,
          account_id,
          action: "error",
          success: false,
          details: errorMessage,
        });
      }
    }

    console.log("\n=== SYNC-CRON-UNIVERSAL COMPLETED ===");
    console.log(`Duration: ${Date.now() - startTime}ms`);
    console.log(`Results: ${results.length} integrations processed`);

    return new Response(
      JSON.stringify({
        success: true,
        mode,
        processed: results.length,
        results,
        duration_ms: Date.now() - startTime,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("CRON UNIVERSAL ERROR:", errorMessage);

    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
