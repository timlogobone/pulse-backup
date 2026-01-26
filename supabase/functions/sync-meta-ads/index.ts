import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const META_APP_ID = Deno.env.get("META_APP_ID")!;
const META_APP_SECRET = Deno.env.get("META_APP_SECRET")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface MetaInsight {
  date_start: string;
  date_stop: string;
  spend: string;
  impressions: string;
  clicks: string;
  reach: string;
  actions?: Array<{
    action_type: string;
    value: string;
  }>;
}

interface MetaInsightsResponse {
  data: MetaInsight[];
  paging?: {
    next?: string;
  };
}

async function refreshTokenIfNeeded(
  supabase: any,
  integration: any
): Promise<string> {
  const credentials = integration.credentials;
  const expiresAt = credentials.expires_at || 0;
  
  // If token expires in less than 7 days, try to refresh
  const sevenDaysFromNow = Date.now() + 7 * 24 * 60 * 60 * 1000;
  
  if (expiresAt > sevenDaysFromNow) {
    return credentials.access_token;
  }

  console.log("Token expiring soon, attempting refresh...");

  try {
    // Exchange for new long-lived token
    const refreshUrl = new URL("https://graph.facebook.com/v24.0/oauth/access_token");
    refreshUrl.searchParams.set("grant_type", "fb_exchange_token");
    refreshUrl.searchParams.set("client_id", META_APP_ID);
    refreshUrl.searchParams.set("client_secret", META_APP_SECRET);
    refreshUrl.searchParams.set("fb_exchange_token", credentials.access_token);

    const response = await fetch(refreshUrl.toString());
    const data = await response.json();

    if (data.access_token) {
      const newExpiresAt = Date.now() + (data.expires_in || 5184000) * 1000;
      
      await supabase
        .from("account_integrations")
        .update({
          credentials: {
            ...credentials,
            access_token: data.access_token,
            expires_at: newExpiresAt,
          },
          updated_at: new Date().toISOString(),
        })
        .eq("id", integration.id);

      console.log("Token refreshed successfully");
      return data.access_token;
    }
  } catch (error) {
    console.error("Failed to refresh token:", error);
  }

  return credentials.access_token;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  let accountId: string | undefined;
  let provider = "meta_ads";

  try {
    // Validate authorization
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Extract token and check if it's SERVICE_ROLE_KEY (for cron/queue calls)
    const token = authHeader.replace("Bearer ", "");
    const isServiceRoleKey = token === SUPABASE_SERVICE_ROLE_KEY;

    // If NOT service role, validate user authentication
    if (!isServiceRoleKey) {
      const supabaseUser = createClient(
        SUPABASE_URL,
        Deno.env.get("SUPABASE_ANON_KEY")!,
        { global: { headers: { Authorization: authHeader } } }
      );

      const { data: { user }, error: authError } = await supabaseUser.auth.getUser();
      if (authError || !user) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const { account_id, date_from, date_to, triggeredBy } = await req.json();
    accountId = account_id;

    if (!account_id) {
      throw new Error("Missing account_id");
    }

    console.log("=== SYNC-META-ADS STARTED ===");
    console.log("Account:", account_id);
    console.log("Date range:", date_from, "to", date_to);

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Get integration
    const { data: integration, error: integrationError } = await supabase
      .from("account_integrations")
      .select("*")
      .eq("account_id", account_id)
      .eq("provider", "meta_ads")
      .single();

    if (integrationError || !integration) {
      throw new Error("Meta Ads integration not found");
    }

    if (!integration.credentials?.access_token) {
      throw new Error("No access token found. Please reconnect Meta Ads.");
    }

    const adAccountId = integration.settings?.ad_account_id;
    if (!adAccountId) {
      throw new Error("No Ad Account configured. Please select an Ad Account in settings.");
    }

    // Refresh token if needed
    const accessToken = await refreshTokenIfNeeded(supabase, integration);

    // Calculate date range
    const syncFromDate = date_from || integration.sync_from_date || 
      new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const syncToDate = date_to || new Date().toISOString().split("T")[0];

    console.log("Fetching insights from", syncFromDate, "to", syncToDate);

    // Fetch insights from Meta Ads API
    // Handle both formats: "498522588600367" or "act_498522588600367"
    const formattedAdAccountId = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
    const insightsUrl = new URL(`https://graph.facebook.com/v24.0/${formattedAdAccountId}/insights`);
    insightsUrl.searchParams.set("access_token", accessToken);
    insightsUrl.searchParams.set("fields", "date_start,date_stop,spend,impressions,clicks,reach,actions");
    insightsUrl.searchParams.set("time_increment", "1"); // Daily breakdown
    insightsUrl.searchParams.set("time_range", JSON.stringify({
      since: syncFromDate,
      until: syncToDate,
    }));
    insightsUrl.searchParams.set("level", "account");
    insightsUrl.searchParams.set("limit", "500");

    const insightsResponse = await fetch(insightsUrl.toString());
    const insightsData: MetaInsightsResponse = await insightsResponse.json();

    if (!insightsResponse.ok) {
      console.error("Insights API error:", insightsData);
      throw new Error(`Meta API error: ${JSON.stringify(insightsData)}`);
    }

    const insights = insightsData.data || [];
    console.log("Fetched", insights.length, "days of insights");

    // Process and upsert daily data
    let recordsUpdated = 0;

    for (const day of insights) {
      const date = day.date_start;
      const spend = parseFloat(day.spend) || 0;
      const reach = parseInt(day.reach) || 0;
      
      // Extract purchase conversions from actions
      let purchases = 0;
      if (day.actions) {
        const purchaseAction = day.actions.find(
          (a) => a.action_type === "purchase" || a.action_type === "omni_purchase"
        );
        if (purchaseAction) {
          purchases = parseInt(purchaseAction.value) || 0;
        }
      }

      // Check if record exists for this date
      const { data: existing } = await supabase
        .from("kpi_daily")
        .select("id, spend_facebook, conversoes_meta, alcance")
        .eq("account_id", account_id)
        .eq("date", date)
        .maybeSingle();

      if (existing) {
        // Update existing record
        const { error: updateError } = await supabase
          .from("kpi_daily")
          .update({
            spend_facebook: spend,
            conversoes_meta: purchases,
            alcance: reach,
          })
          .eq("id", existing.id);

        if (updateError) {
          console.error("Update error for", date, ":", updateError);
        } else {
          recordsUpdated++;
        }
      } else {
        // Insert new record
        const { error: insertError } = await supabase
          .from("kpi_daily")
          .insert({
            account_id,
            date,
            spend_facebook: spend,
            conversoes_meta: purchases,
            alcance: reach,
            // Initialize other fields
            spend: spend, // Will be aggregated with other sources
            revenue: 0,
            sessions: 0,
            orders_paid: 0,
          });

        if (insertError) {
          console.error("Insert error for", date, ":", insertError);
        } else {
          recordsUpdated++;
        }
      }
    }

    console.log("Updated", recordsUpdated, "records");

    // Update integration status
    await supabase
      .from("account_integrations")
      .update({
        status: "connected",
        last_sync_at: new Date().toISOString(),
        last_error: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", integration.id);

    // Log sync
    const duration = Date.now() - startTime;
    const syncTriggeredBy = triggeredBy || (isServiceRoleKey ? "cron" : "manual");
    await supabase.from("sync_logs").insert({
      account_id,
      provider,
      status: "success",
      records_synced: recordsUpdated,
      date_range: { from: syncFromDate, to: syncToDate },
      duration_ms: duration,
      triggered_by: syncTriggeredBy,
    });

    console.log("=== SYNC-META-ADS COMPLETED ===");
    console.log("Duration:", duration, "ms");

    return new Response(
      JSON.stringify({
        success: true,
        records_synced: recordsUpdated,
        date_range: { from: syncFromDate, to: syncToDate },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in sync-meta-ads:", error);
    const message = error instanceof Error ? error.message : "Unknown error";

    // Log error
    if (accountId) {
      const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
      
      await supabase
        .from("account_integrations")
        .update({
          status: "error",
          last_error: message,
          updated_at: new Date().toISOString(),
        })
        .eq("account_id", accountId)
        .eq("provider", provider);

      await supabase.from("sync_logs").insert({
        account_id: accountId,
        provider,
        status: "error",
        records_synced: 0,
        error_message: message,
        duration_ms: Date.now() - startTime,
        triggered_by: "manual",
      });
    }

    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
