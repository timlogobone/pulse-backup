import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface AdInsight {
  ad_id: string;
  ad_name: string;
  adset_id: string;
  adset_name: string;
  campaign_id: string;
  campaign_name: string;
  date: string;
  spend: number;
  impressions: number;
  clicks: number;
  reach: number;
  link_clicks: number;
  landing_page_views: number;
  purchases: number;
  video_plays: number;
  video_plays_3s: number;
  thruplays: number;
  thumbnail_url: string | null;
  format: string;
}

interface AdInfo {
  id: string;
  name: string;
  adset_id: string;
  adset_name: string;
  campaign_id: string;
  campaign_name: string;
  thumbnail_url: string | null;
  format: string;
}

function mapObjectType(objectType: string | undefined): string {
  switch (objectType?.toUpperCase()) {
    case 'VIDEO':
    case 'AD_VIDEO':
      return 'video';
    case 'SHARE':
    case 'CAROUSEL_LINK':
    case 'CAROUSEL':
      return 'carousel';
    case 'PHOTO':
    case 'LINK':
    case 'IMAGE':
    default:
      return 'image';
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { accountId, dateFrom, dateTo } = await req.json();

    if (!accountId || !dateFrom || !dateTo) {
      return new Response(
        JSON.stringify({ error: "Missing required parameters" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get Meta Ads integration credentials
    const { data: integration, error: integrationError } = await supabase
      .from("account_integrations")
      .select("credentials, settings")
      .eq("account_id", accountId)
      .eq("provider", "meta_ads")
      .eq("status", "connected")
      .maybeSingle();

    if (integrationError || !integration) {
      return new Response(
        JSON.stringify({ error: "Meta Ads integration not found or not connected" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const credentials = integration.credentials as { access_token?: string };
    const settings = integration.settings as { ad_account_id?: string };

    if (!credentials?.access_token || !settings?.ad_account_id) {
      return new Response(
        JSON.stringify({ error: "Meta Ads credentials incomplete" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const accessToken = credentials.access_token;
    const adAccountId = settings.ad_account_id.startsWith("act_")
      ? settings.ad_account_id
      : `act_${settings.ad_account_id}`;

    console.log(`Fetching ads for account ${adAccountId}`);

    // Step 1: Fetch all active ads with creative info
    const adsUrl = `https://graph.facebook.com/v21.0/${adAccountId}/ads?fields=id,name,adset_id,adset{name},campaign_id,campaign{name},creative{id,thumbnail_url,object_type}&effective_status=["ACTIVE","PAUSED"]&limit=500&access_token=${accessToken}`;

    const adsResponse = await fetch(adsUrl);
    const adsData = await adsResponse.json();

    if (adsData.error) {
      console.error("Meta API error fetching ads:", adsData.error);
      return new Response(
        JSON.stringify({ error: adsData.error.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build ad info map with thumbnails and format
    const adInfoMap = new Map<string, AdInfo>();
    for (const ad of adsData.data || []) {
      const creative = ad.creative;
      let thumbnailUrl = creative?.thumbnail_url || null;
      const format = mapObjectType(creative?.object_type);

      // If no thumbnail, try to fetch it with specific dimensions
      if (creative?.id && !thumbnailUrl) {
        try {
          const thumbUrl = `https://graph.facebook.com/v21.0/${creative.id}?fields=thumbnail_url&thumbnail_width=400&thumbnail_height=400&access_token=${accessToken}`;
          const thumbResponse = await fetch(thumbUrl);
          const thumbData = await thumbResponse.json();
          if (thumbData.thumbnail_url) {
            thumbnailUrl = thumbData.thumbnail_url;
          }
        } catch (e) {
          console.warn(`Failed to fetch thumbnail for creative ${creative.id}:`, e);
        }
      }

      adInfoMap.set(ad.id, {
        id: ad.id,
        name: ad.name,
        adset_id: ad.adset_id,
        adset_name: ad.adset?.name || "",
        campaign_id: ad.campaign_id,
        campaign_name: ad.campaign?.name || "",
        thumbnail_url: thumbnailUrl,
        format,
      });
    }

    console.log(`Found ${adInfoMap.size} ads with metadata`);

    // Step 2: Fetch ads insights from Meta Graph API
    const insightFields = [
      "ad_id",
      "ad_name",
      "adset_id",
      "adset_name",
      "campaign_id",
      "campaign_name",
      "spend",
      "impressions",
      "clicks",
      "reach",
      "actions",
      "video_play_actions",
    ].join(",");

    const insightsUrl = `https://graph.facebook.com/v21.0/${adAccountId}/insights?fields=${insightFields}&level=ad&time_range={"since":"${dateFrom}","until":"${dateTo}"}&time_increment=1&limit=500&access_token=${accessToken}`;

    const response = await fetch(insightsUrl);
    const responseData = await response.json();

    if (responseData.error) {
      console.error("Meta API error:", responseData.error);
      return new Response(
        JSON.stringify({ error: responseData.error.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const insights: AdInsight[] = [];
    const dataRows = responseData.data || [];

    for (const row of dataRows) {
      // Capture actual date from Meta API response
      const rowDate = row.date_start || dateFrom;

      // Get ad info with thumbnail and format
      const adInfo = adInfoMap.get(row.ad_id);

      // Parse actions
      const actions = row.actions || [];
      const videoActions = row.video_play_actions || [];

      const linkClicks = actions.find((a: any) => a.action_type === "link_click")?.value || 0;
      const landingPageViews = actions.find((a: any) => a.action_type === "landing_page_view")?.value || 0;
      const purchases = actions.find((a: any) => a.action_type === "purchase" || a.action_type === "omni_purchase")?.value || 0;
      const videoPlays = videoActions.find((a: any) => a.action_type === "video_view")?.value || 0;
      const video3s = actions.find((a: any) => a.action_type === "video_view" && a.action_video_type === "3_second")?.value || videoPlays;
      const thruplays = actions.find((a: any) => a.action_type === "video_view" && a.action_video_type === "thruplay")?.value || 0;

      insights.push({
        ad_id: row.ad_id,
        ad_name: row.ad_name,
        adset_id: row.adset_id,
        adset_name: row.adset_name,
        campaign_id: row.campaign_id,
        campaign_name: row.campaign_name,
        date: rowDate,
        spend: parseFloat(row.spend) || 0,
        impressions: parseInt(row.impressions) || 0,
        clicks: parseInt(row.clicks) || 0,
        reach: parseInt(row.reach) || 0,
        link_clicks: parseInt(linkClicks) || 0,
        landing_page_views: parseInt(landingPageViews) || 0,
        purchases: parseInt(purchases) || 0,
        video_plays: parseInt(videoPlays) || 0,
        video_plays_3s: parseInt(video3s) || 0,
        thruplays: parseInt(thruplays) || 0,
        thumbnail_url: adInfo?.thumbnail_url || null,
        format: adInfo?.format || "image",
      });
    }

    console.log(`Parsed ${insights.length} insight records across dates`);

    // Upsert insights to database
    let recordsSynced = 0;
    for (const insight of insights) {
      const { error: upsertError } = await supabase
        .from("meta_ad_insights")
        .upsert(
          {
            account_id: accountId,
            ad_id: insight.ad_id,
            ad_name: insight.ad_name,
            adset_id: insight.adset_id,
            adset_name: insight.adset_name,
            campaign_id: insight.campaign_id,
            campaign_name: insight.campaign_name,
            date: insight.date,
            spend: insight.spend,
            impressions: insight.impressions,
            clicks: insight.clicks,
            link_clicks: insight.link_clicks,
            landing_page_views: insight.landing_page_views,
            purchases: insight.purchases,
            reach: insight.reach,
            video_plays: insight.video_plays,
            video_plays_3s: insight.video_plays_3s,
            thruplays: insight.thruplays,
            thumbnail_url: insight.thumbnail_url,
            format: insight.format,
          },
          { onConflict: "account_id,ad_id,date" }
        );

      if (!upsertError) {
        recordsSynced++;
      } else {
        console.warn(`Upsert error for ad ${insight.ad_id}:`, upsertError.message);
      }
    }

    console.log(`Synced ${recordsSynced} records to database`);

    return new Response(
      JSON.stringify({
        success: true,
        recordsSynced,
        totalAds: adInfoMap.size,
        totalInsights: insights.length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error syncing creative insights:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
