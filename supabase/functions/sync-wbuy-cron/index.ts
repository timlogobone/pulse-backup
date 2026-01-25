import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface AccountIntegration {
  id: string;
  account_id: string;
  provider: string;
  status: string;
  credentials: {
    api_user?: string;
    api_password?: string;
  };
  settings: {
    revenue_source?: string;
    orders_source?: string;
  };
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  console.log("=== SYNC-WBUY-CRON STARTED ===");
  console.log("Time:", new Date().toISOString());

  try {
    // Create admin client
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Fetch all active Wbuy integrations
    const { data: integrations, error: fetchError } = await supabaseAdmin
      .from("account_integrations")
      .select("*")
      .eq("provider", "wbuy")
      .eq("status", "connected");

    if (fetchError) {
      throw new Error(`Failed to fetch integrations: ${fetchError.message}`);
    }

    if (!integrations || integrations.length === 0) {
      console.log("No active Wbuy integrations found");
      return new Response(
        JSON.stringify({ success: true, message: "No active integrations", synced: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Found ${integrations.length} active Wbuy integrations`);

    // Calculate date range: last 3 days
    const today = new Date();
    const threeDaysAgo = new Date(today);
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

    const dateFrom = threeDaysAgo.toISOString().split("T")[0];
    const dateTo = today.toISOString().split("T")[0];

    console.log(`Sync period: ${dateFrom} to ${dateTo}`);

    const results: { accountId: string; success: boolean; error?: string }[] = [];

    // Process each integration
    for (const integration of integrations as AccountIntegration[]) {
      console.log(`\n--- Processing account ${integration.account_id} ---`);

      try {
        // Call the main sync-wbuy function
        const syncUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/sync-wbuy`;
        
        const response = await fetch(syncUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
          },
          body: JSON.stringify({
            accountId: integration.account_id,
            dateFrom,
            dateTo,
            triggeredBy: "cron",
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Sync failed: ${response.status} - ${errorText}`);
        }

        const result = await response.json();
        console.log(`Account ${integration.account_id} synced: ${result.records_synced} records`);
        
        results.push({ accountId: integration.account_id, success: true });

        // Log the sync
        await supabaseAdmin.from("sync_logs").insert({
          account_id: integration.account_id,
          provider: "wbuy",
          status: "success",
          records_synced: result.records_synced || 0,
          triggered_by: "cron",
          date_range: { from: dateFrom, to: dateTo },
          duration_ms: Date.now() - startTime,
        });

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error(`Error syncing account ${integration.account_id}:`, errorMessage);
        
        results.push({ accountId: integration.account_id, success: false, error: errorMessage });

        // Log the failure
        await supabaseAdmin.from("sync_logs").insert({
          account_id: integration.account_id,
          provider: "wbuy",
          status: "error",
          error_message: errorMessage,
          triggered_by: "cron",
          date_range: { from: dateFrom, to: dateTo },
          duration_ms: Date.now() - startTime,
        });
      }

      // Small delay between accounts to avoid overwhelming the API
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    const successCount = results.filter(r => r.success).length;
    const duration = Date.now() - startTime;

    console.log(`\n=== SYNC-WBUY-CRON COMPLETED ===`);
    console.log(`Duration: ${duration}ms`);
    console.log(`Success: ${successCount}/${results.length}`);

    return new Response(
      JSON.stringify({
        success: true,
        synced: successCount,
        total: results.length,
        duration_ms: duration,
        results,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("CRON ERROR:", errorMessage);

    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
