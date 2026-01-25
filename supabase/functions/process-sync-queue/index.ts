import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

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
    console.log(`Date range: ${job.date_from} to ${job.date_to}`);

    try {
      // Call the appropriate sync function based on provider
      let syncUrl: string;
      if (job.provider === "wbuy") {
        syncUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/sync-wbuy`;
      } else {
        throw new Error(`Unsupported provider: ${job.provider}`);
      }

      const response = await fetch(syncUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
        },
        body: JSON.stringify({
          accountId: job.account_id,
          dateFrom: job.date_from,
          dateTo: job.date_to,
          triggeredBy: "queue",
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Sync failed: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      console.log(`Job ${job.id} completed: ${result.records_synced} records synced`);

      // Mark job as completed
      await supabaseAdmin.rpc("complete_sync_job", {
        _job_id: job.id,
        _success: true,
        _error: null,
      });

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

      return new Response(
        JSON.stringify({
          success: true,
          processed: 1,
          job_id: job.id,
          records_synced: result.records_synced,
          remaining_jobs: remaining,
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
