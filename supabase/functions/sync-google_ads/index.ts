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

async function fetchGoogleAdsData(
  accessToken: string,
  customerId: string,
  startDate: string,
  endDate: string
) {
  const developerToken = Deno.env.get("GOOGLE_ADS_DEVELOPER_TOKEN");
  if (!developerToken) {
    throw new Error("Developer Token não configurado. Configure GOOGLE_ADS_DEVELOPER_TOKEN nas secrets do projeto.");
  }

  // Format customer ID (remove dashes)
  const formattedCustomerId = customerId.replace(/-/g, "");
  
  const query = `
    SELECT
      segments.date,
      metrics.cost_micros,
      metrics.impressions,
      metrics.clicks,
      metrics.conversions
    FROM campaign
    WHERE segments.date >= '${startDate}'
      AND segments.date <= '${endDate}'
  `;

  const response = await fetch(
    `https://googleads.googleapis.com/v18/customers/${formattedCustomerId}/googleAds:searchStream`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "developer-token": developerToken,
        "login-customer-id": formattedCustomerId,
      },
      body: JSON.stringify({ query }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    // Try to parse Google Ads API error for better message
    try {
      const errorJson = JSON.parse(errorText);
      const errorDetails = errorJson.error?.message || errorJson.error?.details?.[0]?.errors?.[0]?.message;
      if (errorDetails) {
        throw new Error(`Google Ads API: ${errorDetails}`);
      }
    } catch (parseError) {
      // If not JSON, use raw text
    }
    throw new Error(`Google Ads API error (${response.status}): ${errorText.substring(0, 200)}`);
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

    const { account_id, date_from, date_to } = await req.json();

    if (!account_id) {
      return new Response(JSON.stringify({ error: "Missing account_id" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Get integration credentials
    const { data: integration, error: intError } = await supabase
      .from("account_integrations")
      .select("*")
      .eq("account_id", account_id)
      .eq("provider", "google_ads")
      .single();

    if (intError || !integration) {
      return new Response(JSON.stringify({ error: "Integration not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let credentials = integration.credentials as unknown as Credentials;
    const settings = integration.settings as { customer_id?: string };

    if (!settings.customer_id) {
      return new Response(JSON.stringify({ error: "Customer ID not configured" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Update status to syncing
    await supabase
      .from("account_integrations")
      .update({ status: "syncing" })
      .eq("id", integration.id);

    // Refresh token if expired
    if (credentials.expires_at < Date.now()) {
      credentials = await refreshAccessToken(credentials);
      await supabase
        .from("account_integrations")
        .update({ credentials })
        .eq("id", integration.id);
    }

    // Calculate date range
    const endDate = date_to || new Date().toISOString().split("T")[0];
    const startDate = date_from || integration.sync_from_date || 
      new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    // Fetch Google Ads data
    const adsData = await fetchGoogleAdsData(
      credentials.access_token,
      settings.customer_id,
      startDate,
      endDate
    );

    // Process and aggregate data by date
    const dailySpend: Record<string, { spend: number; conversions: number }> = {};

    // Google Ads API returns results as array of batches
    if (adsData && Array.isArray(adsData)) {
      for (const batch of adsData) {
        if (batch.results) {
          for (const result of batch.results) {
            const date = result.segments?.date;
            const costMicros = parseInt(result.metrics?.costMicros || "0");
            const conversions = parseFloat(result.metrics?.conversions || "0");

            if (date) {
              if (!dailySpend[date]) {
                dailySpend[date] = { spend: 0, conversions: 0 };
              }
              dailySpend[date].spend += costMicros / 1000000; // Convert micros to currency
              dailySpend[date].conversions += conversions;
            }
          }
        }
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
            conversoes_google: Math.round(data.conversions),
          })
          .eq("id", existing.id);
      } else {
        await supabase
          .from("kpi_daily")
          .insert([{
            account_id,
            date,
            spend_google: data.spend,
            conversoes_google: Math.round(data.conversions),
          }]);
      }
      recordsSynced++;
    }

    // Update integration status
    await supabase
      .from("account_integrations")
      .update({
        status: "connected",
        last_sync_at: new Date().toISOString(),
        last_error: null,
      })
      .eq("id", integration.id);

    // Log sync
    await supabase.from("sync_logs").insert([{
      account_id,
      provider: "google_ads",
      status: "success",
      records_synced: recordsSynced,
      date_range: { from: startDate, to: endDate },
      duration_ms: Date.now() - startTime,
      triggered_by: "manual",
    }]);

    return new Response(JSON.stringify({ 
      success: true, 
      records_synced: recordsSynced,
      date_range: { from: startDate, to: endDate }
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
