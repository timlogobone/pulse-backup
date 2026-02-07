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

// Fetch main GA4 data (traffic + funnel)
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

// Fetch Enhanced Ecommerce product-level data (view_item, add_to_cart, purchase by item)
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
    return null; // Don't fail entire sync for product data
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
    return null; // Don't fail the entire sync for regional data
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

  // Sort by priority descending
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

// Track discovered UTM combinations
interface UtmCombination {
  sessions: number;
  source: string;
  medium: string;
  firstSeen: string;
  lastSeen: string;
}

// Map Brazilian state names to UF codes
function mapRegionToUF(region: string): string {
  const regionMap: Record<string, string> = {
    "acre": "AC",
    "alagoas": "AL",
    "amapa": "AP",
    "amazonas": "AM",
    "bahia": "BA",
    "ceara": "CE",
    "distrito federal": "DF",
    "espirito santo": "ES",
    "goias": "GO",
    "maranhao": "MA",
    "mato grosso": "MT",
    "mato grosso do sul": "MS",
    "minas gerais": "MG",
    "para": "PA",
    "paraiba": "PB",
    "parana": "PR",
    "pernambuco": "PE",
    "piaui": "PI",
    "rio de janeiro": "RJ",
    "rio grande do norte": "RN",
    "rio grande do sul": "RS",
    "rondonia": "RO",
    "roraima": "RR",
    "santa catarina": "SC",
    "sao paulo": "SP",
    "sergipe": "SE",
    "tocantins": "TO",
    // Handle accented versions
    "ceará": "CE",
    "espírito santo": "ES",
    "goiás": "GO",
    "maranhão": "MA",
    "paraná": "PR",
    "piauí": "PI",
    "rondônia": "RO",
    "são paulo": "SP",
    "pará": "PA",
    "paraíba": "PB",
    "amapá": "AP",
  };

  const normalized = region.toLowerCase().trim();
  return regionMap[normalized] || region;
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
      return new Response(JSON.stringify({ error: "Property ID not configured" }), {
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

    // Fetch main GA4 data, regional data, and product data in parallel
    const [ga4Data, regionalData, productData] = await Promise.all([
      fetchGA4Data(credentials.access_token, settings.property_id, startDate, endDate),
      fetchGA4RegionalData(credentials.access_token, settings.property_id, startDate, endDate),
      fetchGA4ProductData(credentials.access_token, settings.property_id, startDate, endDate),
    ]);

    // Track UTM combinations for discovery
    const utmCombinations = new Map<string, UtmCombination>();

    // Process main traffic data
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
      sessions_whatsapp: number;
      sessions_email: number;
      sessions_social: number;
      view_page: number;
      add_to_cart: number;
      initiate_checkout: number;
      purchase: number;
      revenue_ga4: number;
    }> = {};

    if (ga4Data.rows) {
      for (const row of ga4Data.rows) {
        const date = row.dimensionValues[0].value;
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
            sessions_whatsapp: 0,
            sessions_email: 0,
            sessions_social: 0,
            view_page: 0,
            add_to_cart: 0,
            initiate_checkout: 0,
            purchase: 0,
            revenue_ga4: 0,
          };
        }

        const classification = classifyChannel(source, medium, utmMappings || []);
        
        // Track UTM combination for discovery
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

        dailyData[formattedDate].sessions += sessions;
        dailyData[formattedDate].users += users;
        dailyData[formattedDate].new_users += newUsers;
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

        // Classify by channel name - map related channels to main session columns
        const channelName = classification.channel;
        
        // Facebook/Meta ecosystem → sessions_facebook
        if (channelName === "facebook" || channelName === "instagram" || 
            channelName === "ig_shopping" || channelName === "meta") {
          dailyData[formattedDate].sessions_facebook += sessions;
        } 
        // Google ecosystem → sessions_google
        else if (channelName === "google" || channelName === "youtube") {
          dailyData[formattedDate].sessions_google += sessions;
        } 
        // Organic search → sessions_organic
        else if (channelName === "organic" || channelName === "seo") {
          dailyData[formattedDate].sessions_organic += sessions;
        } 
        // Direct traffic → sessions_direct
        else if (channelName === "direct") {
          dailyData[formattedDate].sessions_direct += sessions;
        } 
        // TikTok → sessions_tiktok
        else if (channelName === "tiktok") {
          dailyData[formattedDate].sessions_tiktok += sessions;
        }
        // Pinterest → sessions_social (no dedicated column)
        else if (channelName === "pinterest") {
          dailyData[formattedDate].sessions_social += sessions;
        }
        // Influencer → sessions_social
        else if (channelName === "influencer") {
          dailyData[formattedDate].sessions_social += sessions;
        }
        // Referral → sessions_organic (similar behavior)
        else if (channelName === "referral") {
          dailyData[formattedDate].sessions_organic += sessions;
        }

        // Classify by category (WhatsApp, Email, Social, VIP Groups)
        const category = classification.category;
        if (category === "whatsapp" || channelName === "whatsapp" || channelName === "vip_group") {
          dailyData[formattedDate].sessions_whatsapp += sessions;
        } else if (category === "email" || channelName === "email") {
          dailyData[formattedDate].sessions_email += sessions;
        } else if (category === "social" || channelName === "social") {
          dailyData[formattedDate].sessions_social += sessions;
        }
      }
    }

    // Process regional data
    const regionalDailyData: Record<string, Record<string, {
      sessions: number;
      users: number;
      new_users: number;
      page_views: number;
      add_to_cart: number;
      initiate_checkout: number;
    }>> = {};

    if (regionalData?.rows) {
      for (const row of regionalData.rows) {
        const date = row.dimensionValues[0].value;
        const region = row.dimensionValues[1].value;
        const country = row.dimensionValues[2].value;
        
        const sessions = parseInt(row.metricValues[0].value) || 0;
        const users = parseInt(row.metricValues[1].value) || 0;
        const newUsers = parseInt(row.metricValues[2].value) || 0;
        const pageViews = parseInt(row.metricValues[3].value) || 0;
        const addToCarts = parseInt(row.metricValues[4].value) || 0;
        const checkouts = parseInt(row.metricValues[5].value) || 0;

        const formattedDate = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
        const uf = mapRegionToUF(region);

        if (!regionalDailyData[formattedDate]) {
          regionalDailyData[formattedDate] = {};
        }

        if (!regionalDailyData[formattedDate][uf]) {
          regionalDailyData[formattedDate][uf] = {
            sessions: 0,
            users: 0,
            new_users: 0,
            page_views: 0,
            add_to_cart: 0,
            initiate_checkout: 0,
          };
        }

        regionalDailyData[formattedDate][uf].sessions += sessions;
        regionalDailyData[formattedDate][uf].users += users;
        regionalDailyData[formattedDate][uf].new_users += newUsers;
        regionalDailyData[formattedDate][uf].page_views += pageViews;
        regionalDailyData[formattedDate][uf].add_to_cart += addToCarts;
        regionalDailyData[formattedDate][uf].initiate_checkout += checkouts;
      }
    }

    // Prepare all kpi_daily records for batch upsert
    const kpiDailyRecords = Object.entries(dailyData).map(([date, data]) => {
      const bounceRate = data.bounce_rate_count > 0 
        ? (data.bounce_rate_sum / data.bounce_rate_count) * 100
        : 0;
      const avgSessionDuration = data.avg_session_duration_count > 0
        ? data.avg_session_duration_sum / data.avg_session_duration_count
        : 0;
      return {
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
        sessions_whatsapp: data.sessions_whatsapp,
        sessions_email: data.sessions_email,
        sessions_social: data.sessions_social,
        view_page: data.view_page,
        add_to_cart: data.add_to_cart,
        initiate_checkout: data.initiate_checkout,
        purchase: data.purchase,
      };
    });

    // Batch upsert kpi_daily in chunks of 100
    for (let i = 0; i < kpiDailyRecords.length; i += 100) {
      const chunk = kpiDailyRecords.slice(i, i + 100);
      const { error } = await supabase
        .from("kpi_daily")
        .upsert(chunk, { onConflict: "account_id,date" });
      if (!error) recordsSynced += chunk.length;
    }

    // Prepare all regional records for batch upsert
    const regionalRecords: { account_id: string; date: string; region: string; country: string; sessions: number; users: number; new_users: number; page_views: number; add_to_cart: number; initiate_checkout: number }[] = [];
    for (const [date, regions] of Object.entries(regionalDailyData)) {
      for (const [region, data] of Object.entries(regions)) {
        regionalRecords.push({
          account_id,
          date,
          region,
          country: "BR",
          sessions: data.sessions,
          users: data.users,
          new_users: data.new_users,
          page_views: data.page_views,
          add_to_cart: data.add_to_cart,
          initiate_checkout: data.initiate_checkout,
        });
      }
    }

    // Batch upsert regional data in chunks of 100
    for (let i = 0; i < regionalRecords.length; i += 100) {
      const chunk = regionalRecords.slice(i, i + 100);
      const { error } = await supabase
        .from("kpi_daily_by_region")
        .upsert(chunk, { onConflict: "account_id,date,region" });
      if (!error) regionalRecordsSynced += chunk.length;
    }

    // Process and upsert product-level data
    if (productData?.rows) {
      const productDailyData: Record<string, Record<string, {
        item_name: string;
        item_category: string;
        view_item: number;
        add_to_cart: number;
        begin_checkout: number;
        purchase: number;
        revenue: number;
      }>> = {};

      for (const row of productData.rows) {
        const date = row.dimensionValues[0].value;
        const itemId = row.dimensionValues[1].value || "(not set)";
        const itemName = row.dimensionValues[2].value || "";
        const itemCategory = row.dimensionValues[3].value || "";
        
        const viewItem = parseInt(row.metricValues[0].value) || 0;
        const addToCart = parseInt(row.metricValues[1].value) || 0;
        const beginCheckout = parseInt(row.metricValues[2].value) || 0;
        const purchase = parseInt(row.metricValues[3].value) || 0;
        const revenue = parseFloat(row.metricValues[4].value) || 0;

        const formattedDate = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;

        if (!productDailyData[formattedDate]) {
          productDailyData[formattedDate] = {};
        }

        if (!productDailyData[formattedDate][itemId]) {
          productDailyData[formattedDate][itemId] = {
            item_name: itemName,
            item_category: itemCategory,
            view_item: 0,
            add_to_cart: 0,
            begin_checkout: 0,
            purchase: 0,
            revenue: 0,
          };
        }

        productDailyData[formattedDate][itemId].view_item += viewItem;
        productDailyData[formattedDate][itemId].add_to_cart += addToCart;
        productDailyData[formattedDate][itemId].begin_checkout += beginCheckout;
        productDailyData[formattedDate][itemId].purchase += purchase;
        productDailyData[formattedDate][itemId].revenue += revenue;
        // Keep the latest non-empty name/category
        if (itemName) productDailyData[formattedDate][itemId].item_name = itemName;
        if (itemCategory) productDailyData[formattedDate][itemId].item_category = itemCategory;
      }

      // Prepare all product records for batch upsert
      const productRecords: { account_id: string; date: string; item_id: string; item_name: string; item_category: string; view_item: number; add_to_cart: number; begin_checkout: number; purchase: number; revenue: number }[] = [];
      for (const [date, products] of Object.entries(productDailyData)) {
        for (const [itemId, data] of Object.entries(products)) {
          productRecords.push({
            account_id,
            date,
            item_id: itemId,
            item_name: data.item_name,
            item_category: data.item_category,
            view_item: data.view_item,
            add_to_cart: data.add_to_cart,
            begin_checkout: data.begin_checkout,
            purchase: data.purchase,
            revenue: data.revenue,
          });
        }
      }

      // Batch upsert product data in chunks of 100
      for (let i = 0; i < productRecords.length; i += 100) {
        const chunk = productRecords.slice(i, i + 100);
        const { error } = await supabase
          .from("kpi_daily_by_product")
          .upsert(chunk, { onConflict: "account_id,date,item_id" });
        if (!error) productRecordsSynced += chunk.length;
      }
    }

    // Upsert discovered UTM combinations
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

      // Batch upsert in chunks of 100
      for (let i = 0; i < utmRecords.length; i += 100) {
        const chunk = utmRecords.slice(i, i + 100);
        await supabase
          .from("utm_discovered")
          .upsert(chunk, { onConflict: "account_id,utm_source,utm_medium" });
      }
      console.log(`Upserted ${utmRecords.length} discovered UTM combinations`);
    }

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

    console.log(`GA4 sync completed: ${recordsSynced} daily records, ${regionalRecordsSynced} regional records, ${productRecordsSynced} product records`);

    return new Response(JSON.stringify({ 
      success: true, 
      records_synced: recordsSynced,
      regional_records_synced: regionalRecordsSynced,
      product_records_synced: productRecordsSynced,
      date_range: { from: startDate, to: endDate }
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
