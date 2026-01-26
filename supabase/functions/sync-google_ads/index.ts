import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const GOOGLE_CLIENT_ID = Deno.env.get("GOOGLE_CLIENT_ID")!;
const GOOGLE_CLIENT_SECRET = Deno.env.get("GOOGLE_CLIENT_SECRET")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface Credentials {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

async function refreshAccessToken(credentials: Credentials): Promise<Credentials> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      refresh_token: credentials.refresh_token,
      grant_type: "refresh_token",
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to refresh token");
  }

  const tokens = await response.json();
  return {
    access_token: tokens.access_token,
    refresh_token: credentials.refresh_token,
    expires_at: Date.now() + (tokens.expires_in * 1000),
  };
}

// Fetch Google Ads data via GA4 API (when Google Ads is linked to GA4)
// This approach doesn't require a Developer Token!
async function fetchGoogleAdsDataViaGA4(
  accessToken: string,
  propertyId: string,
  startDate: string,
  endDate: string
) {
  const response = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        dateRanges: [{ startDate, endDate }],
        dimensions: [
          { name: "date" },
          { name: "sessionGoogleAdsAccountName" }, // Google Ads account name
        ],
        metrics: [
          { name: "advertiserAdCost" },           // Total spend from Google Ads
          { name: "advertiserAdClicks" },          // Clicks from Google Ads
          { name: "advertiserAdImpressions" },     // Impressions from Google Ads
          { name: "purchaseRevenue" },             // Purchase revenue (GA4)
          { name: "ecommercePurchases" },          // Number of purchases (GA4)
        ],
        dimensionFilter: {
          filter: {
            fieldName: "sessionGoogleAdsAccountName",
            stringFilter: {
              matchType: "FULL_REGEXP",
              value: ".+", // Only rows with Google Ads data
            },
          },
        },
        orderBys: [{ dimension: { dimensionName: "date" }, desc: false }],
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    console.error("GA4 Google Ads API error:", errorText);
    throw new Error(`GA4 API error: ${errorText.substring(0, 200)}`);
  }

  return response.json();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  let recordsSynced = 0;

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

    if (!account_id) {
      return new Response(JSON.stringify({ error: "Missing account_id" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Get Google Ads integration to get customer_id for reference
    const { data: googleAdsIntegration } = await supabase
      .from("account_integrations")
      .select("*")
      .eq("account_id", account_id)
      .eq("provider", "google_ads")
      .maybeSingle();

    // Get GA4 integration - we use GA4 credentials to fetch Google Ads data
    const { data: ga4Integration, error: ga4Error } = await supabase
      .from("account_integrations")
      .select("*")
      .eq("account_id", account_id)
      .eq("provider", "ga4")
      .single();

    if (ga4Error || !ga4Integration) {
      // If no GA4 integration, we can't fetch Google Ads data via GA4
      return new Response(JSON.stringify({ 
        error: "GA4 não está conectado. Para sincronizar Google Ads via GA4, primeiro conecte o GA4." 
      }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const ga4Settings = ga4Integration.settings as { property_id?: string };
    if (!ga4Settings.property_id) {
      return new Response(JSON.stringify({ error: "GA4 property_id não configurado" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let credentials = ga4Integration.credentials as unknown as Credentials;

    // Update Google Ads integration status to syncing
    if (googleAdsIntegration) {
      await supabase
        .from("account_integrations")
        .update({ status: "syncing" })
        .eq("id", googleAdsIntegration.id);
    }

    // Refresh token if expired
    if (credentials.expires_at < Date.now()) {
      credentials = await refreshAccessToken(credentials);
      // Update GA4 credentials (shared OAuth)
      await supabase
        .from("account_integrations")
        .update({ credentials })
        .eq("id", ga4Integration.id);
    }

    // Calculate date range
    const endDate = date_to || new Date().toISOString().split("T")[0];
    const syncFromDate = googleAdsIntegration?.sync_from_date || ga4Integration.sync_from_date;
    const startDate = date_from || syncFromDate || 
      new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    // Fetch Google Ads data via GA4 API
    const adsData = await fetchGoogleAdsDataViaGA4(
      credentials.access_token,
      ga4Settings.property_id,
      startDate,
      endDate
    );

    // Process and aggregate data by date
    const dailySpend: Record<string, { spend: number; clicks: number; impressions: number; purchases: number }> = {};

    if (adsData.rows && Array.isArray(adsData.rows)) {
      for (const row of adsData.rows) {
        const date = row.dimensionValues?.[0]?.value;
        if (!date || date === "(other)") continue;

        // Format date from YYYYMMDD to YYYY-MM-DD
        const formattedDate = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;

        const spend = parseFloat(row.metricValues?.[0]?.value || "0");
        const clicks = parseFloat(row.metricValues?.[1]?.value || "0");
        const impressions = parseFloat(row.metricValues?.[2]?.value || "0");
        const purchases = parseFloat(row.metricValues?.[4]?.value || "0");

        if (!dailySpend[formattedDate]) {
          dailySpend[formattedDate] = { spend: 0, clicks: 0, impressions: 0, purchases: 0 };
        }
        dailySpend[formattedDate].spend += spend;
        dailySpend[formattedDate].clicks += clicks;
        dailySpend[formattedDate].impressions += impressions;
        dailySpend[formattedDate].purchases += purchases;
      }
    }

    // Upsert data to kpi_daily
    for (const [date, data] of Object.entries(dailySpend)) {
      // First check if record exists
      const { data: existing } = await supabase
        .from("kpi_daily")
        .select("id, spend_google")
        .eq("account_id", account_id)
        .eq("date", date)
        .maybeSingle();

      if (existing) {
        await supabase
          .from("kpi_daily")
          .update({
            spend_google: data.spend,
            conversoes_google: Math.round(data.purchases),
          })
          .eq("id", existing.id);
      } else {
        await supabase
          .from("kpi_daily")
          .insert([{
            account_id,
            date,
            spend_google: data.spend,
            conversoes_google: Math.round(data.purchases),
          }]);
      }
      recordsSynced++;
    }

    // Update Google Ads integration status
    if (googleAdsIntegration) {
      await supabase
        .from("account_integrations")
        .update({
          status: "connected",
          last_sync_at: new Date().toISOString(),
          last_error: null,
        })
        .eq("id", googleAdsIntegration.id);
    }

    // Log sync
    const syncTriggeredBy = triggeredBy || (isServiceRoleKey ? "cron" : "manual");
    await supabase.from("sync_logs").insert([{
      account_id,
      provider: "google_ads",
      status: "success",
      records_synced: recordsSynced,
      date_range: { from: startDate, to: endDate },
      duration_ms: Date.now() - startTime,
      triggered_by: syncTriggeredBy,
    }]);

    return new Response(JSON.stringify({ 
      success: true, 
      records_synced: recordsSynced,
      date_range: { from: startDate, to: endDate },
      method: "ga4_linked" // Indicates data was fetched via GA4
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error in sync-google_ads:", error);
    const message = error instanceof Error ? error.message : "Unknown error";

    try {
      const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
      const body = await req.clone().json().catch(() => ({}));
      
      if (body.account_id) {
        await supabase
          .from("account_integrations")
          .update({ status: "error", last_error: message })
          .eq("account_id", body.account_id)
          .eq("provider", "google_ads");

        await supabase.from("sync_logs").insert([{
          account_id: body.account_id,
          provider: "google_ads",
          status: "error",
          records_synced: recordsSynced,
          error_message: message,
          duration_ms: Date.now() - startTime,
          triggered_by: "manual",
        }]);
      }
    } catch {}

    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
