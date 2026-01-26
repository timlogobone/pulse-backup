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
    refresh_token: credentials.refresh_token, // Keep original refresh token
    expires_at: Date.now() + (tokens.expires_in * 1000),
  };
}

async function fetchGA4Data(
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
          { name: "sessionSource" },
          { name: "sessionMedium" },
        ],
        metrics: [
          { name: "sessions" },
          { name: "totalUsers" },
          { name: "newUsers" },
          { name: "bounceRate" },
          { name: "averageSessionDuration" },
          { name: "screenPageViews" },
          { name: "addToCarts" },
          { name: "checkouts" },
          { name: "ecommercePurchases" },
          { name: "purchaseRevenue" },
        ],
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`GA4 API error: ${errorText}`);
  }

  return response.json();
}

function classifyChannel(
  source: string,
  medium: string,
  utmMappings: Array<{ channel: string; utm_source: string | null; utm_medium: string | null; priority: number }>
): string {
  const sourceLower = source?.toLowerCase() || "";
  const mediumLower = medium?.toLowerCase() || "";

  // Sort by priority descending
  const sortedMappings = [...utmMappings].sort((a, b) => b.priority - a.priority);

  for (const mapping of sortedMappings) {
    let sourceMatch = !mapping.utm_source; // If no source filter, it matches
    let mediumMatch = !mapping.utm_medium; // If no medium filter, it matches

    if (mapping.utm_source) {
      const sourcePatterns = mapping.utm_source.split(",").map(s => s.trim().toLowerCase());
      sourceMatch = sourcePatterns.some(pattern => sourceLower.includes(pattern));
    }

    if (mapping.utm_medium) {
      const mediumPatterns = mapping.utm_medium.split(",").map(s => s.trim().toLowerCase());
      mediumMatch = mediumPatterns.some(pattern => mediumLower.includes(pattern));
    }

    if (sourceMatch && mediumMatch) {
      return mapping.channel;
    }
  }

  // Check for direct traffic
  if (sourceLower === "(direct)" || sourceLower === "direct" || mediumLower === "(none)") {
    return "direct";
  }

  return "other";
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

    // Use service role for database operations
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Get integration credentials
    const { data: integration, error: intError } = await supabase
      .from("account_integrations")
      .select("*")
      .eq("account_id", account_id)
      .eq("provider", "ga4")
      .single();

    if (intError || !integration) {
      return new Response(JSON.stringify({ error: "Integration not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let credentials = integration.credentials as unknown as Credentials;
    const settings = integration.settings as { property_id?: string };

    if (!settings.property_id) {
      return new Response(JSON.stringify({ error: "Property ID not configured" }), {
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

    // Get UTM mappings
    const { data: utmMappings } = await supabase
      .from("utm_channel_mappings")
      .select("*")
      .eq("account_id", account_id)
      .eq("is_active", true);

    // Calculate date range
    const endDate = date_to || new Date().toISOString().split("T")[0];
    const startDate = date_from || integration.sync_from_date || 
      new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    // Fetch GA4 data
    const ga4Data = await fetchGA4Data(
      credentials.access_token,
      settings.property_id,
      startDate,
      endDate
    );

    // Process and aggregate data by date
    const dailyData: Record<string, {
      sessions: number;
      users: number;
      new_users: number;
      bounce_rate_sum: number;
      bounce_rate_count: number;
      avg_session_duration_sum: number;
      avg_session_duration_count: number;
      sessions_facebook: number;
      sessions_google: number;
      sessions_organic: number;
      sessions_direct: number;
      sessions_tiktok: number;
      view_page: number;
      add_to_cart: number;
      initiate_checkout: number;
      purchase: number;
      revenue_ga4: number;
    }> = {};

    if (ga4Data.rows) {
      for (const row of ga4Data.rows) {
        const date = row.dimensionValues[0].value; // YYYYMMDD format
        const source = row.dimensionValues[1].value;
        const medium = row.dimensionValues[2].value;
        
        const sessions = parseInt(row.metricValues[0].value) || 0;
        const users = parseInt(row.metricValues[1].value) || 0;
        const newUsers = parseInt(row.metricValues[2].value) || 0;
        const bounceRate = parseFloat(row.metricValues[3].value) || 0;
        const avgSessionDuration = parseFloat(row.metricValues[4].value) || 0;
        const pageViews = parseInt(row.metricValues[5].value) || 0;
        const addToCarts = parseInt(row.metricValues[6].value) || 0;
        const checkouts = parseInt(row.metricValues[7].value) || 0;
        const purchases = parseInt(row.metricValues[8].value) || 0;
        const revenue = parseFloat(row.metricValues[9].value) || 0;

        // Format date to YYYY-MM-DD
        const formattedDate = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;

        if (!dailyData[formattedDate]) {
          dailyData[formattedDate] = {
            sessions: 0,
            users: 0,
            new_users: 0,
            bounce_rate_sum: 0,
            bounce_rate_count: 0,
            avg_session_duration_sum: 0,
            avg_session_duration_count: 0,
            sessions_facebook: 0,
            sessions_google: 0,
            sessions_organic: 0,
            sessions_direct: 0,
            sessions_tiktok: 0,
            view_page: 0,
            add_to_cart: 0,
            initiate_checkout: 0,
            purchase: 0,
            revenue_ga4: 0,
          };
        }

        const channel = classifyChannel(source, medium, utmMappings || []);
        
        dailyData[formattedDate].sessions += sessions;
        dailyData[formattedDate].users += users;
        dailyData[formattedDate].new_users += newUsers;
        // Weighted average for bounce rate and session duration
        if (sessions > 0) {
          dailyData[formattedDate].bounce_rate_sum += bounceRate * sessions;
          dailyData[formattedDate].bounce_rate_count += sessions;
          dailyData[formattedDate].avg_session_duration_sum += avgSessionDuration * sessions;
          dailyData[formattedDate].avg_session_duration_count += sessions;
        }
        dailyData[formattedDate].view_page += pageViews;
        dailyData[formattedDate].add_to_cart += addToCarts;
        dailyData[formattedDate].initiate_checkout += checkouts;
        dailyData[formattedDate].purchase += purchases;
        dailyData[formattedDate].revenue_ga4 += revenue;

        // Classify sessions by channel
        if (channel === "facebook") {
          dailyData[formattedDate].sessions_facebook += sessions;
        } else if (channel === "google") {
          dailyData[formattedDate].sessions_google += sessions;
        } else if (channel === "organic") {
          dailyData[formattedDate].sessions_organic += sessions;
        } else if (channel === "direct") {
          dailyData[formattedDate].sessions_direct += sessions;
        } else if (channel === "tiktok") {
          dailyData[formattedDate].sessions_tiktok += sessions;
        }
      }
    }

    // Upsert data to kpi_daily
    for (const [date, data] of Object.entries(dailyData)) {
      // Calculate weighted averages
      const bounceRate = data.bounce_rate_count > 0 
        ? (data.bounce_rate_sum / data.bounce_rate_count) * 100 // Convert to percentage
        : 0;
      const avgSessionDuration = data.avg_session_duration_count > 0
        ? data.avg_session_duration_sum / data.avg_session_duration_count
        : 0;

      const { error: upsertError } = await supabase
        .from("kpi_daily")
        .upsert({
          account_id,
          date,
          sessions: data.sessions,
          users: data.users,
          new_users: data.new_users,
          bounce_rate: bounceRate,
          avg_session_duration: avgSessionDuration,
          sessions_facebook: data.sessions_facebook,
          sessions_google: data.sessions_google,
          sessions_organic: data.sessions_organic,
          sessions_direct: data.sessions_direct,
          sessions_tiktok: data.sessions_tiktok,
          view_page: data.view_page,
          add_to_cart: data.add_to_cart,
          initiate_checkout: data.initiate_checkout,
          purchase: data.purchase,
          // Note: We don't override revenue here as it may come from e-commerce platform
        }, { onConflict: "account_id,date" });

      if (!upsertError) {
        recordsSynced++;
      }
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
    const syncTriggeredBy = triggeredBy || (isServiceRoleKey ? "cron" : "manual");
    await supabase.from("sync_logs").insert([{
      account_id,
      provider: "ga4",
      status: "success",
      records_synced: recordsSynced,
      date_range: { from: startDate, to: endDate },
      duration_ms: Date.now() - startTime,
      triggered_by: syncTriggeredBy,
    }]);

    return new Response(JSON.stringify({ 
      success: true, 
      records_synced: recordsSynced,
      date_range: { from: startDate, to: endDate }
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error in sync-ga4:", error);
    const message = error instanceof Error ? error.message : "Unknown error";

    // Try to log the error
    try {
      const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
      const body = await req.clone().json().catch(() => ({}));
      
      if (body.account_id) {
        await supabase
          .from("account_integrations")
          .update({ status: "error", last_error: message })
          .eq("account_id", body.account_id)
          .eq("provider", "ga4");

        await supabase.from("sync_logs").insert([{
          account_id: body.account_id,
          provider: "ga4",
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
