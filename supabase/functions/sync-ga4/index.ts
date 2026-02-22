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
    const errorBody = await response.text();
    console.error("Google token refresh failed:", errorBody);
    throw new Error(`Failed to refresh token: ${errorBody}`);
  }

  const tokens = await response.json();
  return {
    access_token: tokens.access_token,
    refresh_token: credentials.refresh_token,
    expires_at: Date.now() + (tokens.expires_in * 1000),
  };
}

// ─── REPORT 1: Aggregated Totals (date only, no source/medium) ───
// Returns EXACT totals that match GA4 UI
async function fetchGA4Totals(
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
        dimensions: [{ name: "date" }],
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
    throw new Error(`GA4 Totals API error: ${errorText}`);
  }

  return response.json();
}

// ─── REPORT 2: Channel Distribution (sessions only, by source/medium) ───
// Used to calculate proportional channel breakdown
async function fetchGA4ChannelDistribution(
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
        ],
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`GA4 Channel Distribution API error: ${errorText}`);
  }

  return response.json();
}

// Fetch Enhanced Ecommerce product-level data
async function fetchGA4ProductData(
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
          { name: "itemId" },
          { name: "itemName" },
          { name: "itemCategory" },
        ],
        metrics: [
          { name: "itemsViewed" },
          { name: "itemsAddedToCart" },
          { name: "itemsCheckedOut" },
          { name: "itemsPurchased" },
          { name: "itemRevenue" },
        ],
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`GA4 Product API error: ${errorText}`);
    return null;
  }

  return response.json();
}

// ─── REPORT 5: Funnel Users (unique users per funnel event) ───
async function fetchGA4FunnelUsers(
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
        dimensions: [{ name: "date" }, { name: "eventName" }],
        metrics: [{ name: "totalUsers" }],
        dimensionFilter: {
          filter: {
            fieldName: "eventName",
            inListFilter: {
              values: ["view_item", "add_to_cart", "begin_checkout"],
            },
          },
        },
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`GA4 Funnel Users API error: ${errorText}`);
    return null;
  }

  return response.json();
}

// Fetch regional data (sessions by region/state)
async function fetchGA4RegionalData(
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
          { name: "region" },
          { name: "country" },
        ],
        metrics: [
          { name: "sessions" },
          { name: "totalUsers" },
          { name: "newUsers" },
          { name: "screenPageViews" },
          { name: "addToCarts" },
          { name: "checkouts" },
        ],
        dimensionFilter: {
          filter: {
            fieldName: "country",
            stringFilter: {
              matchType: "EXACT",
              value: "Brazil",
            },
          },
        },
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`GA4 Regional API error: ${errorText}`);
    return null;
  }

  return response.json();
}

interface ChannelClassification {
  channel: string;
  category: string;
}

function classifyChannel(
  source: string,
  medium: string,
  utmMappings: Array<{ channel: string; category?: string | null; utm_source: string | null; utm_medium: string | null; priority: number }>
): ChannelClassification {
  const sourceLower = source?.toLowerCase() || "";
  const mediumLower = medium?.toLowerCase() || "";

  const sortedMappings = [...utmMappings].sort((a, b) => b.priority - a.priority);

  for (const mapping of sortedMappings) {
    let sourceMatch = !mapping.utm_source;
    let mediumMatch = !mapping.utm_medium;

    if (mapping.utm_source) {
      const sourcePatterns = mapping.utm_source.split(",").map(s => s.trim().toLowerCase());
      sourceMatch = sourcePatterns.some(pattern => sourceLower.includes(pattern));
    }

    if (mapping.utm_medium) {
      const mediumPatterns = mapping.utm_medium.split(",").map(s => s.trim().toLowerCase());
      mediumMatch = mediumPatterns.some(pattern => mediumLower.includes(pattern));
    }

    if (sourceMatch && mediumMatch) {
      return { channel: mapping.channel, category: mapping.category || "other" };
    }
  }

  if (sourceLower === "(direct)" || sourceLower === "direct" || mediumLower === "(none)") {
    return { channel: "direct", category: "direct" };
  }

  return { channel: "other", category: "other" };
}

interface UtmCombination {
  sessions: number;
  source: string;
  medium: string;
  firstSeen: string;
  lastSeen: string;
}

function mapRegionToUF(region: string): string {
  const regionMap: Record<string, string> = {
    "acre": "AC", "alagoas": "AL", "amapa": "AP", "amazonas": "AM",
    "bahia": "BA", "ceara": "CE", "distrito federal": "DF", "espirito santo": "ES",
    "goias": "GO", "maranhao": "MA", "mato grosso": "MT", "mato grosso do sul": "MS",
    "minas gerais": "MG", "para": "PA", "paraiba": "PB", "parana": "PR",
    "pernambuco": "PE", "piaui": "PI", "rio de janeiro": "RJ", "rio grande do norte": "RN",
    "rio grande do sul": "RS", "rondonia": "RO", "roraima": "RR", "santa catarina": "SC",
    "sao paulo": "SP", "sergipe": "SE", "tocantins": "TO",
    "ceará": "CE", "espírito santo": "ES", "goiás": "GO", "maranhão": "MA",
    "paraná": "PR", "piauí": "PI", "rondônia": "RO", "são paulo": "SP",
    "pará": "PA", "paraíba": "PB", "amapá": "AP",
  };
  return regionMap[region.toLowerCase().trim()] || region;
}

// Map a channel classification to the appropriate session column
function addSessionsToChannel(
  channelSessions: Record<string, number>,
  classification: ChannelClassification,
  sessions: number
) {
  const ch = classification.channel;
  const cat = classification.category;

  // Facebook/Meta ecosystem
  if (ch === "facebook" || ch === "instagram" || ch === "ig_shopping" || ch === "meta") {
    channelSessions.sessions_facebook = (channelSessions.sessions_facebook || 0) + sessions;
  }
  // Google ecosystem
  else if (ch === "google" || ch === "youtube") {
    channelSessions.sessions_google = (channelSessions.sessions_google || 0) + sessions;
  }
  // Organic
  else if (ch === "organic" || ch === "seo" || ch === "referral") {
    channelSessions.sessions_organic = (channelSessions.sessions_organic || 0) + sessions;
  }
  // Direct
  else if (ch === "direct") {
    channelSessions.sessions_direct = (channelSessions.sessions_direct || 0) + sessions;
  }
  // TikTok
  else if (ch === "tiktok") {
    channelSessions.sessions_tiktok = (channelSessions.sessions_tiktok || 0) + sessions;
  }
  // Pinterest / Influencer → social
  else if (ch === "pinterest" || ch === "influencer") {
    channelSessions.sessions_social = (channelSessions.sessions_social || 0) + sessions;
  }

  // Category-based (WhatsApp, Email, Social)
  if (cat === "whatsapp" || ch === "whatsapp" || ch === "vip_group") {
    channelSessions.sessions_whatsapp = (channelSessions.sessions_whatsapp || 0) + sessions;
  } else if (cat === "email" || ch === "email") {
    channelSessions.sessions_email = (channelSessions.sessions_email || 0) + sessions;
  } else if (cat === "social" || ch === "social") {
    channelSessions.sessions_social = (channelSessions.sessions_social || 0) + sessions;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  let recordsSynced = 0;
  let regionalRecordsSynced = 0;
  let productRecordsSynced = 0;

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const isServiceRoleKey = token === SUPABASE_SERVICE_ROLE_KEY;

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
      console.warn(`GA4 sync skipped for account ${account_id}: Property ID not configured yet`);
      return new Response(JSON.stringify({ 
        error: "Property ID not configured",
        skipped: true,
        message: "Configure a propriedade GA4 antes de sincronizar."
      }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    await supabase
      .from("account_integrations")
      .update({ status: "syncing" })
      .eq("id", integration.id);

    if (credentials.expires_at < Date.now()) {
      credentials = await refreshAccessToken(credentials);
      await supabase
        .from("account_integrations")
        .update({ credentials })
        .eq("id", integration.id);
    }

    const { data: utmMappings } = await supabase
      .from("utm_channel_mappings")
      .select("*")
      .eq("account_id", account_id)
      .eq("is_active", true);

    const endDate = date_to || new Date().toISOString().split("T")[0];
    const startDate = date_from || integration.sync_from_date || 
      new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    // ─── Fetch all GA4 reports in parallel ───
    const [totalsData, channelData, regionalData, productData, funnelUsersData] = await Promise.all([
      fetchGA4Totals(credentials.access_token, settings.property_id, startDate, endDate),
      fetchGA4ChannelDistribution(credentials.access_token, settings.property_id, startDate, endDate),
      fetchGA4RegionalData(credentials.access_token, settings.property_id, startDate, endDate),
      fetchGA4ProductData(credentials.access_token, settings.property_id, startDate, endDate),
      fetchGA4FunnelUsers(credentials.access_token, settings.property_id, startDate, endDate),
    ]);

    // ─── Step 1: Parse Report 1 (Totals) ───
    const dailyTotals: Record<string, {
      sessions: number;
      users: number;
      new_users: number;
      bounce_rate: number;
      avg_session_duration: number;
      view_page: number;
      add_to_cart: number;
      initiate_checkout: number;
      purchase: number;
      revenue_ga4: number;
    }> = {};

    if (totalsData.rows) {
      for (const row of totalsData.rows) {
        const date = row.dimensionValues[0].value;
        const formattedDate = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;

        dailyTotals[formattedDate] = {
          sessions: parseInt(row.metricValues[0].value) || 0,
          users: parseInt(row.metricValues[1].value) || 0,
          new_users: parseInt(row.metricValues[2].value) || 0,
          bounce_rate: (parseFloat(row.metricValues[3].value) || 0) * 100,
          avg_session_duration: parseFloat(row.metricValues[4].value) || 0,
          view_page: parseInt(row.metricValues[5].value) || 0,
          add_to_cart: parseInt(row.metricValues[6].value) || 0,
          initiate_checkout: parseInt(row.metricValues[7].value) || 0,
          purchase: parseInt(row.metricValues[8].value) || 0,
          revenue_ga4: parseFloat(row.metricValues[9].value) || 0,
        };
      }
    }

    console.log(`Report 1 (Totals): ${Object.keys(dailyTotals).length} days parsed`);

    // ─── Step 1b: Parse Report 5 (Funnel Users — unique users per event) ───
    const dailyFunnelUsers: Record<string, {
      users_view_item: number;
      users_add_to_cart: number;
      users_begin_checkout: number;
    }> = {};

    if (funnelUsersData?.rows) {
      for (const row of funnelUsersData.rows) {
        const date = row.dimensionValues[0].value;
        const eventName = row.dimensionValues[1].value;
        const users = parseInt(row.metricValues[0].value) || 0;
        const formattedDate = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;

        if (!dailyFunnelUsers[formattedDate]) {
          dailyFunnelUsers[formattedDate] = { users_view_item: 0, users_add_to_cart: 0, users_begin_checkout: 0 };
        }

        if (eventName === "view_item") dailyFunnelUsers[formattedDate].users_view_item = users;
        else if (eventName === "add_to_cart") dailyFunnelUsers[formattedDate].users_add_to_cart = users;
        else if (eventName === "begin_checkout") dailyFunnelUsers[formattedDate].users_begin_checkout = users;
      }
      console.log(`Report 5 (Funnel Users): ${Object.keys(dailyFunnelUsers).length} days parsed`);
    } else {
      console.log("Report 5 (Funnel Users): no data or failed, funnel user columns will be 0");
    }

    // ─── Step 2: Parse Report 2 (Channel Distribution) ───
    // Raw sessions per source/medium per day
    const channelRawSessions: Record<string, Array<{
      source: string;
      medium: string;
      sessions: number;
      classification: ChannelClassification;
    }>> = {};

    const utmCombinations = new Map<string, UtmCombination>();

    if (channelData.rows) {
      for (const row of channelData.rows) {
        const date = row.dimensionValues[0].value;
        const source = row.dimensionValues[1].value;
        const medium = row.dimensionValues[2].value;
        const sessions = parseInt(row.metricValues[0].value) || 0;
        const formattedDate = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;

        if (!channelRawSessions[formattedDate]) {
          channelRawSessions[formattedDate] = [];
        }

        const classification = classifyChannel(source, medium, utmMappings || []);
        channelRawSessions[formattedDate].push({ source, medium, sessions, classification });

        // Track UTM discovery
        const utmKey = `${source || "(not set)"}|${medium || "(not set)"}`;
        if (!utmCombinations.has(utmKey)) {
          utmCombinations.set(utmKey, {
            sessions: 0,
            source: source || "(not set)",
            medium: medium || "(not set)",
            firstSeen: formattedDate,
            lastSeen: formattedDate,
          });
        }
        const utmData = utmCombinations.get(utmKey)!;
        utmData.sessions += sessions;
        if (formattedDate < utmData.firstSeen) utmData.firstSeen = formattedDate;
        if (formattedDate > utmData.lastSeen) utmData.lastSeen = formattedDate;
      }
    }

    console.log(`Report 2 (Channel Distribution): ${Object.keys(channelRawSessions).length} days parsed`);

    // ─── Step 3: Merge — use totals from R1, distribute channels proportionally from R2 ───
    const kpiDailyRecords = Object.entries(dailyTotals).map(([date, totals]) => {
      const channelEntries = channelRawSessions[date] || [];

      // Sum raw sessions from Report 2 for this day
      const rawTotal = channelEntries.reduce((sum, e) => sum + e.sessions, 0);

      // Aggregate raw channel sessions into buckets
      const rawChannelBuckets: Record<string, number> = {};
      for (const entry of channelEntries) {
        addSessionsToChannel(rawChannelBuckets, entry.classification, entry.sessions);
      }

      // Scale proportionally: (rawBucket / rawTotal) * actualTotal
      const actualSessions = totals.sessions;
      const scale = rawTotal > 0 ? actualSessions / rawTotal : 0;

      return {
        account_id,
        date,
        sessions: actualSessions,
        users: totals.users,
        new_users: totals.new_users,
        bounce_rate: totals.bounce_rate,
        avg_session_duration: totals.avg_session_duration,
        view_page: totals.view_page,
        add_to_cart: totals.add_to_cart,
        initiate_checkout: totals.initiate_checkout,
        purchase: totals.purchase,
        sessions_facebook: Math.round((rawChannelBuckets.sessions_facebook || 0) * scale),
        sessions_google: Math.round((rawChannelBuckets.sessions_google || 0) * scale),
        sessions_organic: Math.round((rawChannelBuckets.sessions_organic || 0) * scale),
        sessions_direct: Math.round((rawChannelBuckets.sessions_direct || 0) * scale),
        sessions_tiktok: Math.round((rawChannelBuckets.sessions_tiktok || 0) * scale),
        sessions_whatsapp: Math.round((rawChannelBuckets.sessions_whatsapp || 0) * scale),
        sessions_email: Math.round((rawChannelBuckets.sessions_email || 0) * scale),
        sessions_social: Math.round((rawChannelBuckets.sessions_social || 0) * scale),
        // Funnel users (unique users per event)
        users_view_item: dailyFunnelUsers[date]?.users_view_item || 0,
        users_add_to_cart: dailyFunnelUsers[date]?.users_add_to_cart || 0,
        users_begin_checkout: dailyFunnelUsers[date]?.users_begin_checkout || 0,
      };
    });

    // Batch upsert kpi_daily
    for (let i = 0; i < kpiDailyRecords.length; i += 100) {
      const chunk = kpiDailyRecords.slice(i, i + 100);
      const { error } = await supabase
        .from("kpi_daily")
        .upsert(chunk, { onConflict: "account_id,date" });
      if (!error) recordsSynced += chunk.length;
    }

    // ─── Process regional data (unchanged) ───
    const regionalRecords: Array<{
      account_id: string; date: string; region: string; country: string;
      sessions: number; users: number; new_users: number;
      page_views: number; add_to_cart: number; initiate_checkout: number;
    }> = [];

    if (regionalData?.rows) {
      const regionalDailyData: Record<string, Record<string, {
        sessions: number; users: number; new_users: number;
        page_views: number; add_to_cart: number; initiate_checkout: number;
      }>> = {};

      for (const row of regionalData.rows) {
        const date = row.dimensionValues[0].value;
        const region = row.dimensionValues[1].value;
        const formattedDate = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
        const uf = mapRegionToUF(region);

        if (!regionalDailyData[formattedDate]) regionalDailyData[formattedDate] = {};
        if (!regionalDailyData[formattedDate][uf]) {
          regionalDailyData[formattedDate][uf] = {
            sessions: 0, users: 0, new_users: 0,
            page_views: 0, add_to_cart: 0, initiate_checkout: 0,
          };
        }

        const d = regionalDailyData[formattedDate][uf];
        d.sessions += parseInt(row.metricValues[0].value) || 0;
        d.users += parseInt(row.metricValues[1].value) || 0;
        d.new_users += parseInt(row.metricValues[2].value) || 0;
        d.page_views += parseInt(row.metricValues[3].value) || 0;
        d.add_to_cart += parseInt(row.metricValues[4].value) || 0;
        d.initiate_checkout += parseInt(row.metricValues[5].value) || 0;
      }

      for (const [date, regions] of Object.entries(regionalDailyData)) {
        for (const [region, data] of Object.entries(regions)) {
          regionalRecords.push({ account_id, date, region, country: "BR", ...data });
        }
      }
    }

    for (let i = 0; i < regionalRecords.length; i += 100) {
      const chunk = regionalRecords.slice(i, i + 100);
      const { error } = await supabase
        .from("kpi_daily_by_region")
        .upsert(chunk, { onConflict: "account_id,date,region" });
      if (!error) regionalRecordsSynced += chunk.length;
    }

    // ─── Process product data (unchanged) ───
    if (productData?.rows) {
      const productDailyData: Record<string, Record<string, {
        item_name: string; item_category: string;
        view_item: number; add_to_cart: number; begin_checkout: number;
        purchase: number; revenue: number;
      }>> = {};

      for (const row of productData.rows) {
        const date = row.dimensionValues[0].value;
        const itemId = row.dimensionValues[1].value || "(not set)";
        const itemName = row.dimensionValues[2].value || "";
        const itemCategory = row.dimensionValues[3].value || "";
        const formattedDate = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;

        if (!productDailyData[formattedDate]) productDailyData[formattedDate] = {};
        if (!productDailyData[formattedDate][itemId]) {
          productDailyData[formattedDate][itemId] = {
            item_name: itemName, item_category: itemCategory,
            view_item: 0, add_to_cart: 0, begin_checkout: 0, purchase: 0, revenue: 0,
          };
        }

        const d = productDailyData[formattedDate][itemId];
        d.view_item += parseInt(row.metricValues[0].value) || 0;
        d.add_to_cart += parseInt(row.metricValues[1].value) || 0;
        d.begin_checkout += parseInt(row.metricValues[2].value) || 0;
        d.purchase += parseInt(row.metricValues[3].value) || 0;
        d.revenue += parseFloat(row.metricValues[4].value) || 0;
        if (itemName) d.item_name = itemName;
        if (itemCategory) d.item_category = itemCategory;
      }

      const productRecords: Array<{
        account_id: string; date: string; item_id: string; item_name: string;
        item_category: string; view_item: number; add_to_cart: number;
        begin_checkout: number; purchase: number; revenue: number;
      }> = [];

      for (const [date, products] of Object.entries(productDailyData)) {
        for (const [itemId, data] of Object.entries(products)) {
          productRecords.push({ account_id, date, item_id: itemId, ...data });
        }
      }

      for (let i = 0; i < productRecords.length; i += 100) {
        const chunk = productRecords.slice(i, i + 100);
        const { error } = await supabase
          .from("kpi_daily_by_product")
          .upsert(chunk, { onConflict: "account_id,date,item_id" });
        if (!error) productRecordsSynced += chunk.length;
      }
    }

    // ─── UTM Discovery (unchanged) ───
    if (utmCombinations.size > 0) {
      const utmRecords = Array.from(utmCombinations.values()).map(data => {
        const classification = classifyChannel(data.source, data.medium, utmMappings || []);
        return {
          account_id,
          utm_source: data.source,
          utm_medium: data.medium,
          sessions_count: data.sessions,
          first_seen_at: data.firstSeen,
          last_seen_at: data.lastSeen,
          assigned_channel: classification.channel,
        };
      });

      for (let i = 0; i < utmRecords.length; i += 100) {
        const chunk = utmRecords.slice(i, i + 100);
        await supabase
          .from("utm_discovered")
          .upsert(chunk, { onConflict: "account_id,utm_source,utm_medium" });
      }
      console.log(`Upserted ${utmRecords.length} discovered UTM combinations`);
    }

    // ─── Finalize ───
    await supabase
      .from("account_integrations")
      .update({
        status: "connected",
        last_sync_at: new Date().toISOString(),
        last_error: null,
      })
      .eq("id", integration.id);

    const syncTriggeredBy = triggeredBy || (isServiceRoleKey ? "cron" : "manual");
    await supabase.from("sync_logs").insert([{
      account_id,
      provider: "ga4",
      status: "success",
      records_synced: recordsSynced + regionalRecordsSynced + productRecordsSynced,
      date_range: { from: startDate, to: endDate },
      duration_ms: Date.now() - startTime,
      triggered_by: syncTriggeredBy,
    }]);

    console.log(`GA4 sync completed: ${recordsSynced} daily, ${regionalRecordsSynced} regional, ${productRecordsSynced} product records`);

    return new Response(JSON.stringify({ 
      success: true, 
      records_synced: recordsSynced,
      regional_records_synced: regionalRecordsSynced,
      product_records_synced: productRecordsSynced,
      date_range: { from: startDate, to: endDate },
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error in sync-ga4:", error);
    const message = error instanceof Error ? error.message : "Unknown error";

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
