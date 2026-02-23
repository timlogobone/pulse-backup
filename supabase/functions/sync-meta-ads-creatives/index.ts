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
  revenue: number;
  video_plays: number;
  video_plays_3s: number;
  thruplays: number;
  thumbnail_url: string | null;
  video_source_url: string | null;
  image_url: string | null;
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
  video_source_url: string | null;
  image_url: string | null;
  format: string;
  video_id: string | null;
  effective_status: string;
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

// Split date range into smaller chunks (max 7 days each)
function getDateChunks(dateFrom: string, dateTo: string, chunkDays: number = 7): Array<{from: string, to: string}> {
  const chunks: Array<{from: string, to: string}> = [];
  const startDate = new Date(dateFrom);
  const endDate = new Date(dateTo);
  
  let currentStart = new Date(startDate);
  
  while (currentStart <= endDate) {
    const currentEnd = new Date(currentStart);
    currentEnd.setDate(currentEnd.getDate() + chunkDays - 1);
    
    // Don't go past the end date
    if (currentEnd > endDate) {
      currentEnd.setTime(endDate.getTime());
    }
    
    chunks.push({
      from: currentStart.toISOString().split('T')[0],
      to: currentEnd.toISOString().split('T')[0],
    });
    
    // Move to next chunk
    currentStart = new Date(currentEnd);
    currentStart.setDate(currentStart.getDate() + 1);
  }
  
  return chunks;
}

// Fetch all pages of data from Meta API
async function fetchAllPages(initialUrl: string): Promise<any[]> {
  const allData: any[] = [];
  let url: string | null = initialUrl;
  let pageCount = 0;
  const maxPages = 10; // Safety limit
  
  while (url && pageCount < maxPages) {
    const res: Response = await fetch(url);
    const json: any = await res.json();
    
    if (json.error) {
      throw new Error(json.error.message || "Meta API error");
    }
    
    if (json.data) {
      allData.push(...json.data);
    }
    
    // Check for next page
    url = json.paging?.next || null;
    pageCount++;
  }
  
  return allData;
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
      .in("status", ["connected", "syncing"])
      .maybeSingle();

    if (integrationError || !integration) {
      return new Response(
        JSON.stringify({ error: "Meta Ads integration not found or not connected" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const credentials = integration.credentials as { access_token?: string };
    const settings = integration.settings as { ad_account_id?: string; ad_accounts?: Array<{ id: string; name: string; is_active: boolean }> };

    if (!credentials?.access_token) {
      return new Response(
        JSON.stringify({ error: "Meta Ads credentials incomplete" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get ad accounts to sync (multi-account support with backward compat)
    let adAccountIds: Array<{ id: string; name: string }> = [];
    
    if (settings?.ad_accounts && Array.isArray(settings.ad_accounts)) {
      adAccountIds = settings.ad_accounts
        .filter((a) => a.is_active)
        .map((a) => ({ id: a.id, name: a.name }));
    } else if (settings?.ad_account_id) {
      adAccountIds = [{ id: settings.ad_account_id, name: settings.ad_account_id }];
    }

    if (adAccountIds.length === 0) {
      return new Response(
        JSON.stringify({ error: "No Ad Account configured" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validation logging for data isolation
    console.log(`=== SYNC CREATIVES ===`);
    console.log(`App Account ID: ${accountId}`);
    console.log(`Syncing ${adAccountIds.length} ad account(s):`, adAccountIds.map(a => a.id));

    const accessToken = credentials.access_token;

    console.log(`Date range: ${dateFrom} to ${dateTo}`);

    // Step 1: Fetch all active/paused ads with creative info from ALL ad accounts
    const adInfoMap = new Map<string, AdInfo>();

    for (const adAccount of adAccountIds) {
      const adAccountId = adAccount.id.startsWith("act_") ? adAccount.id : `act_${adAccount.id}`;
      console.log(`Fetching ads for ad account: ${adAccount.id}`);

      const adsUrl = `https://graph.facebook.com/v21.0/${adAccountId}/ads?fields=id,name,adset_id,adset{name},campaign_id,campaign{name},effective_status,creative{id,thumbnail_url,object_type,video_id,image_url}&thumbnail_width=720&thumbnail_height=720&effective_status=["ACTIVE","PAUSED"]&limit=100&access_token=${accessToken}`;

      let accountAds: any[] = [];
      try {
        accountAds = await fetchAllPages(adsUrl);
      } catch (e) {
        console.error(`Error fetching ads for ${adAccount.id}:`, e);
        continue; // Skip this account, continue with others
      }

      console.log(`  → ${accountAds.length} ads from ${adAccount.id}`);

      for (const ad of accountAds) {
        const creative = ad.creative;
        let thumbnailUrl = creative?.thumbnail_url || null;
        const format = mapObjectType(creative?.object_type);
        const videoId = creative?.video_id || null;
        const imageUrl = creative?.image_url || null;

        let videoSourceUrl: string | null = null;
        if (videoId) {
          try {
            const videoRes = await fetch(
              `https://graph.facebook.com/v21.0/${videoId}?fields=source,picture&access_token=${accessToken}`
            );
            const videoData = await videoRes.json();
            videoSourceUrl = videoData.source || null;
            // Use video picture as high-res thumbnail fallback
            if (videoData.picture && (!thumbnailUrl || thumbnailUrl.includes('p64x64'))) {
              thumbnailUrl = videoData.picture;
            }
            console.log(`  Video ${videoId}: source=${videoSourceUrl ? 'YES' : 'NO'}, picture=${videoData.picture ? 'YES' : 'NO'}`);
          } catch (e) {
            console.warn(`Failed to fetch video source for ${videoId}:`, e);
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
          video_source_url: videoSourceUrl,
          image_url: imageUrl,
          format,
          video_id: videoId,
          effective_status: ad.effective_status || "UNKNOWN",
        });
      }
    }

    console.log(`Found ${adInfoMap.size} ads with metadata`);

    // Step 2: Fetch insights in date chunks to avoid "too much data" error
    const dateChunks = getDateChunks(dateFrom, dateTo, 7); // 7-day chunks
    console.log(`Split date range into ${dateChunks.length} chunks`);

    const insights: AdInsight[] = [];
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
      "action_values",
      "video_play_actions",
    ].join(",");

    for (const chunk of dateChunks) {
      for (const adAccount of adAccountIds) {
        const chunkAdAccountId = adAccount.id.startsWith("act_") ? adAccount.id : `act_${adAccount.id}`;
        console.log(`Fetching insights for ${chunk.from} to ${chunk.to} from ${adAccount.id}`);
      
        const insightsUrl = `https://graph.facebook.com/v21.0/${chunkAdAccountId}/insights?fields=${insightFields}&level=ad&time_range={"since":"${chunk.from}","until":"${chunk.to}"}&time_increment=1&limit=100&access_token=${accessToken}`;

      let chunkData: any[] = [];
      try {
        chunkData = await fetchAllPages(insightsUrl);
      } catch (e) {
        console.warn(`Error fetching insights for chunk ${chunk.from}-${chunk.to}:`, e);
        // Continue with other chunks
        continue;
      }

      for (const row of chunkData) {
        const rowDate = row.date_start || chunk.from;
        const adInfo = adInfoMap.get(row.ad_id);

        // Parse actions and action_values
        const actions = row.actions || [];
        const actionValues = row.action_values || [];
        const videoActions = row.video_play_actions || [];

        const linkClicks = actions.find((a: any) => a.action_type === "link_click")?.value || 0;
        const landingPageViews = actions.find((a: any) => a.action_type === "landing_page_view")?.value || 0;
        
        // Meta can return purchase counts under different action types
        const purchaseAction = actions.find((a: any) => 
          a.action_type === "purchase" || 
          a.action_type === "omni_purchase" ||
          a.action_type === "onsite_conversion.purchase" ||
          a.action_type === "offsite_conversion.fb_pixel_purchase"
        );
        const purchases = purchaseAction?.value || 0;
        
        // Get revenue from action_values (monetary value of purchases)
        const revenueAction = actionValues.find((a: any) => 
          a.action_type === "purchase" || 
          a.action_type === "omni_purchase" ||
          a.action_type === "onsite_conversion.purchase" ||
          a.action_type === "offsite_conversion.fb_pixel_purchase"
        );
        const revenue = revenueAction?.value || 0;
        
        // Debug logging for first few rows with purchases
        if (parseInt(purchases) > 0 && insights.length < 5) {
          console.log(`Ad ${row.ad_id}: purchases=${purchases}, revenue=${revenue}`);
          console.log(`  action_values sample:`, JSON.stringify(actionValues.slice(0, 3)));
        }
        
        // TSR fix: video_view in actions is already 3-second views per Meta docs
        // Only use video_play_actions fallback if actions doesn't have video_view
        const video3sFromActions = actions.find((a: any) => a.action_type === "video_view")?.value || 0;
        const videoPlays = videoActions.find((a: any) => a.action_type === "video_view")?.value || video3sFromActions;
        const video3s = video3sFromActions || videoPlays; // video_view = 3s views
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
          revenue: parseFloat(revenue) || 0,
          video_plays: parseInt(videoPlays) || 0,
          video_plays_3s: parseInt(video3s) || 0,
          thruplays: parseInt(thruplays) || 0,
          thumbnail_url: adInfo?.thumbnail_url || null,
          video_source_url: adInfo?.video_source_url || null,
          image_url: adInfo?.image_url || null,
          format: adInfo?.format || "image",
        });
      }
      } // end adAccount loop
    } // end chunk loop

    console.log(`Parsed ${insights.length} insight records across all chunks`);

    // Batch upsert insights to database
    let recordsSynced = 0;
    const batchSize = 50;
    
    for (let i = 0; i < insights.length; i += batchSize) {
      const batch = insights.slice(i, i + batchSize);
      const upsertData = batch.map(insight => {
        const adInfo = adInfoMap.get(insight.ad_id);
        return {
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
          revenue: insight.revenue,
          reach: insight.reach,
          video_plays: insight.video_plays,
          video_plays_3s: insight.video_plays_3s,
          thruplays: insight.thruplays,
          thumbnail_url: insight.thumbnail_url,
          video_source_url: insight.video_source_url,
          image_url: (insight as any).image_url || null,
          format: insight.format,
          effective_status: adInfo?.effective_status || null,
        };
      });

      const { error: upsertError, count } = await supabase
        .from("meta_ad_insights")
        .upsert(upsertData, { onConflict: "account_id,ad_id,date", count: "exact" });

      if (!upsertError) {
        recordsSynced += batch.length;
      } else {
        console.warn(`Batch upsert error:`, upsertError.message);
      }
    }

    console.log(`Synced ${recordsSynced} records to database`);

    // Clean up old data (retention policy: 90 days)
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - 90);
    const cutoffDateStr = cutoffDate.toISOString().split('T')[0];

    console.log(`Cleaning up records older than ${cutoffDateStr} for account ${accountId}`);

    const { error: deleteError, count: deletedCount } = await supabase
      .from("meta_ad_insights")
      .delete({ count: "exact" })
      .eq("account_id", accountId)
      .lt("date", cutoffDateStr);

    if (deleteError) {
      console.warn(`Failed to clean up old records:`, deleteError.message);
    } else if (deletedCount && deletedCount > 0) {
      console.log(`Cleaned up ${deletedCount} records older than 90 days`);
    } else {
      console.log(`No old records to clean up`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        recordsSynced,
        totalAds: adInfoMap.size,
        totalInsights: insights.length,
        recordsCleaned: deletedCount || 0,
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
