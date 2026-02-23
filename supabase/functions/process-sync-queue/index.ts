import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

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

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  console.log("=== PROCESS-SYNC-QUEUE STARTED ===");
  console.log("Time:", new Date().toISOString());

  try {
    // Create admin client
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // === AUTO-RECOVERY: Reset stuck jobs (processing > 30 min) ===
    const { data: stuckJobs } = await supabaseAdmin
      .from("sync_queue")
      .select("id, provider, account_id, attempts, date_from, date_to")
      .eq("status", "processing")
      .lt("started_at", new Date(Date.now() - 30 * 60 * 1000).toISOString());

    if (stuckJobs && stuckJobs.length > 0) {
      console.log(`Found ${stuckJobs.length} stuck jobs, recovering...`);
      
      // First, clean up old failed/completed jobs to avoid unique constraint conflicts
      await supabaseAdmin
        .from("sync_queue")
        .delete()
        .in("status", ["failed", "completed"]);
      
      for (const stuck of stuckJobs) {
        const maxAttempts = 3;
        const newStatus = (stuck.attempts || 1) >= maxAttempts ? "failed" : "pending";
        const newAttempts = (stuck.attempts || 1) + (newStatus === "pending" ? 1 : 0);

        const { error: updateError } = await supabaseAdmin
          .from("sync_queue")
          .update({
            status: newStatus,
            started_at: null,
            error_message: newStatus === "failed"
              ? `Falhou após ${maxAttempts} tentativas (timeout)`
              : `Recuperado automaticamente (tentativa ${newAttempts})`,
            completed_at: newStatus === "failed" ? new Date().toISOString() : null,
            attempts: newAttempts,
          })
          .eq("id", stuck.id);

        if (updateError) {
          console.error(`Failed to recover job ${stuck.id}: ${updateError.message}`);
          // Fallback: delete the stuck job so it can be recreated
          await supabaseAdmin.from("sync_queue").delete().eq("id", stuck.id);
          console.log(`Job ${stuck.id} (${stuck.provider}): deleted (constraint conflict)`);
        } else {
          console.log(`Job ${stuck.id} (${stuck.provider}): ${newStatus}`);
        }
      }
    }

    // Get next pending job using the database function
    const { data: jobs, error: fetchError } = await supabaseAdmin
      .rpc("get_next_sync_job");

    if (fetchError) {
      throw new Error(`Failed to fetch next job: ${fetchError.message}`);
    }

    if (!jobs || jobs.length === 0) {
      console.log("No pending sync jobs in queue");
      return new Response(
        JSON.stringify({ success: true, message: "No pending jobs", processed: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const job = jobs[0];
    console.log(`Processing job ${job.id} for account ${job.account_id}`);
    console.log(`Provider: ${job.provider}`);
    console.log(`Date range: ${job.date_from} to ${job.date_to}`);

    try {
      // Get the sync function URL for this provider
      const syncUrl = getSyncFunctionUrl(job.provider);
      console.log(`Calling sync function: ${syncUrl}`);

      // Add timeout of 270 seconds (less than the 300s edge function limit)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 270000);

      let response: Response;
      try {
        // Call the appropriate sync function
        response = await fetch(syncUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          },
          body: JSON.stringify({
            accountId: job.account_id,
            account_id: job.account_id, // Some functions use different param names
            dateFrom: job.date_from,
            date_from: job.date_from,
            dateTo: job.date_to,
            date_to: job.date_to,
            triggeredBy: "queue",
          }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
      } catch (fetchError) {
        clearTimeout(timeoutId);
        // Handle AbortError (timeout) specifically
        const errorMessage = fetchError instanceof Error 
          ? (fetchError.name === 'AbortError' ? 'Timeout na sincronização (270s)' : fetchError.message)
          : String(fetchError);
        throw new Error(errorMessage);
      }

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Sync failed: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      console.log(`Job ${job.id} completed: ${result.records_synced || 0} records synced`);

      // Mark job as completed
      await supabaseAdmin.rpc("complete_sync_job", {
        _job_id: job.id,
        _success: true,
        _error: null,
      });

      // WBUY rate limit: wait 60 seconds before allowing next job
      // This makes WBUY jobs run every ~2 minutes (1 min cron + 1 min delay)
      if (job.provider === "wbuy") {
        console.log("WBUY job completed - waiting 60s for rate limit reset...");
        await new Promise(resolve => setTimeout(resolve, 60000));
      }

      // Update last_backfill_date on the integration
      await supabaseAdmin
        .from("account_integrations")
        .update({ 
          last_backfill_date: job.date_to,
          updated_at: new Date().toISOString(),
        })
        .eq("account_id", job.account_id)
        .eq("provider", job.provider);

      // Log the sync
      await supabaseAdmin.from("sync_logs").insert({
        account_id: job.account_id,
        provider: job.provider,
        status: "success",
        records_synced: result.records_synced || 0,
        triggered_by: "queue",
        date_range: { from: job.date_from, to: job.date_to },
        duration_ms: Date.now() - startTime,
      });

      // Check remaining jobs for this account
      const { data: remainingJobs } = await supabaseAdmin
        .from("sync_queue")
        .select("id")
        .eq("account_id", job.account_id)
        .eq("provider", job.provider)
        .eq("status", "pending");

      const remaining = remainingJobs?.length || 0;
      console.log(`Remaining jobs for ${job.provider}: ${remaining}`);

      // If no more jobs, mark backfill as complete
      if (remaining === 0) {
        console.log(`Backfill complete for ${job.provider} on account ${job.account_id}`);
        await supabaseAdmin
          .from("account_integrations")
          .update({ 
            initial_sync_complete: true,
            status: "connected",
            last_error: null,
            updated_at: new Date().toISOString(),
          })
          .eq("account_id", job.account_id)
          .eq("provider", job.provider);
      }

      return new Response(
        JSON.stringify({
          success: true,
          processed: 1,
          job_id: job.id,
          provider: job.provider,
          records_synced: result.records_synced || 0,
          remaining_jobs: remaining,
          backfill_complete: remaining === 0,
          duration_ms: Date.now() - startTime,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );

    } catch (syncError) {
      const errorMessage = syncError instanceof Error ? syncError.message : String(syncError);
      console.error(`Job ${job.id} failed:`, errorMessage);

      // Mark job as failed
      await supabaseAdmin.rpc("complete_sync_job", {
        _job_id: job.id,
        _success: false,
        _error: errorMessage,
      });

      // Log the failure
      await supabaseAdmin.from("sync_logs").insert({
        account_id: job.account_id,
        provider: job.provider,
        status: "error",
        error_message: errorMessage,
        triggered_by: "queue",
        date_range: { from: job.date_from, to: job.date_to },
        duration_ms: Date.now() - startTime,
      });

      return new Response(
        JSON.stringify({
          success: false,
          job_id: job.id,
          provider: job.provider,
          error: errorMessage,
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("QUEUE PROCESSOR ERROR:", errorMessage);

    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
