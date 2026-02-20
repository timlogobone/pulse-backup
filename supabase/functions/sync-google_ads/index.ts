import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  googleAdsSearchStream,
  lookupGeoTargetConstantNames,
  normalizeGeoNameToUf,
  sanitizeCustomerId,
} from "../_shared/googleAdsApi.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const GOOGLE_CLIENT_ID = Deno.env.get("GOOGLE_CLIENT_ID")!;
const GOOGLE_CLIENT_SECRET = Deno.env.get("GOOGLE_CLIENT_SECRET")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GOOGLE_ADS_DEVELOPER_TOKEN = Deno.env.get("GOOGLE_ADS_DEVELOPER_TOKEN")!;

interface Credentials {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

// GA4 region name to Brazilian UF mapping
const GA4_REGION_TO_UF: Record<string, string> = {
  "state of acre": "AC",
  "state of alagoas": "AL",
  "state of amapa": "AP",
  "state of amazonas": "AM",
  "state of bahia": "BA",
  "state of ceara": "CE",
  "federal district": "DF",
  "state of espirito santo": "ES",
  "state of goias": "GO",
  "state of maranhao": "MA",
  "state of mato grosso": "MT",
  "state of mato grosso do sul": "MS",
  "state of minas gerais": "MG",
  "state of para": "PA",
  "state of paraiba": "PB",
  "state of parana": "PR",
  "state of pernambuco": "PE",
  "state of piaui": "PI",
  "state of rio de janeiro": "RJ",
  "state of rio grande do norte": "RN",
  "state of rio grande do sul": "RS",
  "state of rondonia": "RO",
  "state of roraima": "RR",
  "state of santa catarina": "SC",
  "state of sao paulo": "SP",
  "state of sergipe": "SE",
  "state of tocantins": "TO",
  // Also add without "State of" prefix
  "acre": "AC",
  "alagoas": "AL",
  "amapa": "AP", "amapá": "AP",
  "amazonas": "AM",
  "bahia": "BA",
  "ceara": "CE", "ceará": "CE",
  "distrito federal": "DF",
  "espirito santo": "ES", "espírito santo": "ES",
  "goias": "GO", "goiás": "GO",
  "maranhao": "MA", "maranhão": "MA",
  "mato grosso": "MT",
  "mato grosso do sul": "MS",
  "minas gerais": "MG",
  "para": "PA", "pará": "PA",
  "paraiba": "PB", "paraíba": "PB",
  "parana": "PR", "paraná": "PR",
  "pernambuco": "PE",
  "piaui": "PI", "piauí": "PI",
  "rio de janeiro": "RJ",
  "rio grande do norte": "RN",
  "rio grande do sul": "RS",
  "rondonia": "RO", "rondônia": "RO",
  "roraima": "RR",
  "santa catarina": "SC",
  "sao paulo": "SP", "são paulo": "SP",
  "sergipe": "SE",
  "tocantins": "TO",
};

function normalizeGA4Region(region: string): string | null {
  if (!region) return null;
  const normalized = region.toLowerCase().trim();
  return GA4_REGION_TO_UF[normalized] || null;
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

// Fetch Google Ads regional data via GA4 API
// Note: We remove the sessionGoogleAdsAccountName filter since combining it with
// region dimension can cause compatibility issues in GA4 API. We rely on 
// advertiserAdCost metric which only has values when traffic comes from Google Ads.
async function fetchGoogleAdsRegionalDataViaGA4(
  accessToken: string,
  propertyId: string,
  startDate: string,
  endDate: string
): Promise<{ rows?: any[]; error?: string }> {
  try {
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
            { name: "country" },    // Include country for filtering
            { name: "region" },     // Geographic region (state)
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
              fieldName: "country",
              stringFilter: { matchType: "EXACT", value: "Brazil" },
            },
          },
          orderBys: [{ dimension: { dimensionName: "date" }, desc: false }],
          limit: 10000, // Ensure we get all rows
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("GA4 Regional API error:", errorText);
      return { rows: [], error: errorText.substring(0, 500) };
    }

    return await response.json();
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error("GA4 Regional fetch exception:", errorMsg);
    return { rows: [], error: errorMsg };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  let recordsSynced = 0;
  let regionalRecordsSynced = 0;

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

    console.log("=== SYNC-GOOGLE_ADS STARTED ===");
    console.log("Account:", account_id);
    console.log("Date range:", startDate, "to", endDate);

    // Fetch Google Ads data via GA4 API (national totals)
    const adsData = await fetchGoogleAdsDataViaGA4(
      credentials.access_token,
      ga4Settings.property_id,
      startDate,
      endDate
    );

    // Process and aggregate data by date
    let dailySpend: Record<string, { spend: number; clicks: number; impressions: number; purchases: number }> = {};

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

    const ga4NationalSpendTotal = Object.values(dailySpend).reduce((acc, v) => acc + (v.spend || 0), 0);
    let usedGoogleAdsApiForNational = false;

    // Fallback: if GA4 returns 0 cost (common when Google Ads isn't linked properly in GA4 reporting),
    // fetch spend directly from Google Ads API. We use the GA4 access token since it's the same
    // Google OAuth and is already refreshed.
    if (ga4NationalSpendTotal <= 0.000001 && googleAdsIntegration?.settings?.customer_id) {
      try {
        console.log("GA4 national spend is 0. Falling back to Google Ads API...");

        // Use the already-refreshed GA4 access token (same Google OAuth)
        const googleAdsAccessToken = credentials.access_token;

        const customerId = sanitizeCustomerId((googleAdsIntegration.settings as any)?.customer_id);
        if (!customerId) {
          throw new Error("Google Ads customer_id missing");
        }

        const query = `
          SELECT
            segments.date,
            metrics.cost_micros,
            metrics.clicks,
            metrics.impressions,
            metrics.conversions,
            metrics.conversions_value
          FROM customer
          WHERE segments.date BETWEEN '${startDate}' AND '${endDate}'
        `;

        const results = await googleAdsSearchStream({
          accessToken: googleAdsAccessToken,
          customerId,
          developerToken: GOOGLE_ADS_DEVELOPER_TOKEN,
          query,
        });

        const apiDaily: Record<string, { spend: number; clicks: number; impressions: number; purchases: number }> = {};

        for (const r of results) {
          const d = r?.segments?.date;
          if (!d) continue;

          const costMicros = Number(r?.metrics?.costMicros || 0);
          const spend = costMicros / 1_000_000;
          const clicks = Number(r?.metrics?.clicks || 0);
          const impressions = Number(r?.metrics?.impressions || 0);
          const purchases = Number(r?.metrics?.conversions || 0);

          if (!apiDaily[d]) apiDaily[d] = { spend: 0, clicks: 0, impressions: 0, purchases: 0 };
          apiDaily[d].spend += spend;
          apiDaily[d].clicks += clicks;
          apiDaily[d].impressions += impressions;
          apiDaily[d].purchases += purchases;
        }

        dailySpend = apiDaily;
        usedGoogleAdsApiForNational = true;

        console.log(
          "Google Ads API national rows:",
          Object.keys(dailySpend).length,
          "Total spend:",
          Object.values(dailySpend).reduce((acc, v) => acc + (v.spend || 0), 0)
        );
      } catch (e) {
        console.error("Google Ads API fallback (national) failed:", e);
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
            clicks_google: Math.round(data.clicks),
            impressions_google: Math.round(data.impressions),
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
            clicks_google: Math.round(data.clicks),
            impressions_google: Math.round(data.impressions),
          }]);
      }
      recordsSynced++;
    }

    console.log("Updated", recordsSynced, "national records");

    // ===== FETCH REGIONAL DATA =====
    console.log("Fetching regional Google Ads data...");
    let regionalError: string | null = null;

    // Aggregate regional data by (date, UF) before upserting
    const regionalAggregated: Record<string, {
      spend: number;
      clicks: number;
      impressions: number;
      revenue: number;
      conversions: number;
    }> = {};

    let unmappedRegions = 0;
    const unmappedSamples: string[] = [];
    let usedGoogleAdsApiForRegional = false;

    // Try GA4 first for regional data
    const regionalData = await fetchGoogleAdsRegionalDataViaGA4(
      credentials.access_token,
      ga4Settings.property_id,
      startDate,
      endDate
    );

    if (regionalData.error) {
      regionalError = regionalData.error;
      console.error("GA4 Regional data fetch failed:", regionalError);
    }

    console.log("GA4 returned", regionalData.rows?.length || 0, "regional rows");

    // Process GA4 regional data
    if (regionalData.rows && Array.isArray(regionalData.rows)) {
      for (const row of regionalData.rows) {
        const dateRaw = row.dimensionValues?.[0]?.value;
        const countryRaw = row.dimensionValues?.[1]?.value;
        const regionRaw = row.dimensionValues?.[2]?.value;
        
        if (!dateRaw || dateRaw === "(other)") continue;
        if (countryRaw !== "Brazil") continue;
        if (!regionRaw || regionRaw === "(not set)") continue;

        const date = `${dateRaw.slice(0, 4)}-${dateRaw.slice(4, 6)}-${dateRaw.slice(6, 8)}`;
        
        const uf = normalizeGA4Region(regionRaw);
        if (!uf) {
          unmappedRegions++;
          if (unmappedSamples.length < 5) {
            unmappedSamples.push(regionRaw);
          }
          continue;
        }

        const spend = parseFloat(row.metricValues?.[0]?.value || "0");
        const clicks = parseInt(row.metricValues?.[1]?.value || "0");
        const impressions = parseInt(row.metricValues?.[2]?.value || "0");
        const revenue = parseFloat(row.metricValues?.[3]?.value || "0");
        const conversions = parseInt(row.metricValues?.[4]?.value || "0");

        if (spend <= 0 && clicks <= 0 && impressions <= 0) continue;

        const key = `${date}|${uf}`;
        if (!regionalAggregated[key]) {
          regionalAggregated[key] = { spend: 0, clicks: 0, impressions: 0, revenue: 0, conversions: 0 };
        }
        regionalAggregated[key].spend += spend;
        regionalAggregated[key].clicks += clicks;
        regionalAggregated[key].impressions += impressions;
        regionalAggregated[key].revenue += revenue;
        regionalAggregated[key].conversions += conversions;
      }
    }

    // Check if GA4 returned any regional spend
    const ga4RegionalSpendTotal = Object.values(regionalAggregated).reduce((acc, v) => acc + (v.spend || 0), 0);
    console.log("GA4 regional spend total:", ga4RegionalSpendTotal);

    // FALLBACK: If GA4 regional spend is 0 but we have google_ads integration, query Google Ads API directly
    // We use the GA4 access token since it's the same Google OAuth and is already refreshed.
    if (ga4RegionalSpendTotal <= 0.000001 && googleAdsIntegration?.settings?.customer_id) {
      try {
        console.log("GA4 regional spend is 0. Falling back to Google Ads API (geographic_view)...");

        // Use the already-refreshed GA4 access token (same Google OAuth)
        const googleAdsAccessToken = credentials.access_token;

        const customerId = sanitizeCustomerId((googleAdsIntegration.settings as any)?.customer_id);
        if (!customerId) {
          throw new Error("Google Ads customer_id missing");
        }

        // Query geographic_view for regional data (Brazilian states)
        // geo_target_region is the subdivision (state) level
        const regionalQuery = `
          SELECT
            segments.date,
            segments.geo_target_region,
            metrics.cost_micros,
            metrics.clicks,
            metrics.impressions,
            metrics.conversions,
            metrics.conversions_value
          FROM geographic_view
          WHERE segments.date BETWEEN '${startDate}' AND '${endDate}'
        `;

        const regionalResults = await googleAdsSearchStream({
          accessToken: googleAdsAccessToken,
          customerId,
          developerToken: GOOGLE_ADS_DEVELOPER_TOKEN,
          query: regionalQuery,
        });

        console.log("Google Ads API returned", regionalResults.length, "geographic rows");

        // Collect unique geo_target_region resource names to look up their names
        const geoResourceNames = new Set<string>();
        for (const r of regionalResults) {
          const geoRegion = r?.segments?.geoTargetRegion;
          if (geoRegion) geoResourceNames.add(geoRegion);
        }

        console.log("Found", geoResourceNames.size, "unique geo_target_region resources");

        // Lookup geo target constant names
        let geoNameLookup: Record<string, { name: string; countryCode?: string; targetType?: string }> = {};
        if (geoResourceNames.size > 0) {
          geoNameLookup = await lookupGeoTargetConstantNames({
            accessToken: googleAdsAccessToken,
            customerId,
            developerToken: GOOGLE_ADS_DEVELOPER_TOKEN,
            resourceNames: Array.from(geoResourceNames),
          });
          console.log("Looked up", Object.keys(geoNameLookup).length, "geo names");
        }

        // Now process the results
        for (const r of regionalResults) {
          const d = r?.segments?.date;
          const geoRegion = r?.segments?.geoTargetRegion;
          if (!d || !geoRegion) continue;

          // Get the geo target name
          const geoInfo = geoNameLookup[geoRegion];
          if (!geoInfo?.name) {
            unmappedRegions++;
            if (unmappedSamples.length < 5) {
              unmappedSamples.push(geoRegion);
            }
            continue;
          }

          // Only process Brazilian states
          if (geoInfo.countryCode && geoInfo.countryCode !== "BR") continue;

          // Normalize geo name to UF
          const uf = normalizeGeoNameToUf(geoInfo.name);
          if (!uf) {
            unmappedRegions++;
            if (unmappedSamples.length < 5) {
              unmappedSamples.push(geoInfo.name);
            }
            continue;
          }

          const costMicros = Number(r?.metrics?.costMicros || 0);
          const spend = costMicros / 1_000_000;
          const clicks = Number(r?.metrics?.clicks || 0);
          const impressions = Number(r?.metrics?.impressions || 0);
          const conversions = Number(r?.metrics?.conversions || 0);
          const revenue = Number(r?.metrics?.conversionsValue || 0);

          if (spend <= 0 && clicks <= 0 && impressions <= 0) continue;

          const key = `${d}|${uf}`;
          if (!regionalAggregated[key]) {
            regionalAggregated[key] = { spend: 0, clicks: 0, impressions: 0, revenue: 0, conversions: 0 };
          }
          regionalAggregated[key].spend += spend;
          regionalAggregated[key].clicks += clicks;
          regionalAggregated[key].impressions += impressions;
          regionalAggregated[key].revenue += revenue;
          regionalAggregated[key].conversions += conversions;
        }

        usedGoogleAdsApiForRegional = true;
        console.log("After Google Ads API fallback, regional keys:", Object.keys(regionalAggregated).length);
      } catch (e) {
        console.error("Google Ads API fallback (regional) failed:", e);
        regionalError = e instanceof Error ? e.message : String(e);
      }
    }

    if (unmappedRegions > 0) {
      console.log(`Unmapped regions: ${unmappedRegions} rows. Samples:`, unmappedSamples);
    }

    // Batch upsert regional data
    const regionalRecords = Object.entries(regionalAggregated).map(([key, data]) => {
      const [date, uf] = key.split("|");
      return {
        account_id,
        date,
        region: uf,
        provider: "google_ads",
        spend: data.spend,
        impressions: data.impressions,
        clicks: data.clicks,
        reach: 0,
        conversions: data.conversions,
        conversion_value: data.revenue,
      };
    });

    console.log(`Upserting ${regionalRecords.length} aggregated regional records...`);

    // Upsert in batches of 100
    const BATCH_SIZE = 100;
    for (let i = 0; i < regionalRecords.length; i += BATCH_SIZE) {
      const batch = regionalRecords.slice(i, i + BATCH_SIZE);
      const { error: upsertError } = await supabase
        .from("ads_spend_by_region")
        .upsert(batch, {
          onConflict: "account_id,date,region,provider",
        });

      if (upsertError) {
        console.error(`Batch upsert error at ${i}:`, upsertError);
      } else {
        regionalRecordsSynced += batch.length;
      }
    }

    console.log("Updated", regionalRecordsSynced, "regional records", usedGoogleAdsApiForRegional ? "(via Google Ads API)" : "(via GA4)");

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
      records_synced: recordsSynced + regionalRecordsSynced,
      date_range: { from: startDate, to: endDate },
      duration_ms: Date.now() - startTime,
      triggered_by: syncTriggeredBy,
    }]);

    console.log("=== SYNC-GOOGLE_ADS COMPLETED ===");
    console.log("Duration:", Date.now() - startTime, "ms");
    console.log("National records:", recordsSynced, "| Regional records:", regionalRecordsSynced);

    return new Response(JSON.stringify({ 
      success: true, 
      records_synced: recordsSynced,
      regional_records_synced: regionalRecordsSynced,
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
