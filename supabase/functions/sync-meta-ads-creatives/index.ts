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
    
    if (currentEnd > endDate) {
      currentEnd.setTime(endDate.getTime());
    }
    
    chunks.push({
      from: currentStart.toISOString().split('T')[0],
      to: currentEnd.toISOString().split('T')[0],
    });
    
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
  const maxPages = 10;
  
  while (url && pageCount < maxPages) {
    const res: Response = await fetch(url);
    const json: any = await res.json();
    
    if (json.error) {
      throw new Error(json.error.message || "Meta API error");
    }
    
    if (json.data) {
      allData.push(...json.data);
    }
    
    url = json.paging?.next || null;
    pageCount++;
  }
  
  return allData;
}

// Batch fetch video source URLs and high-res pictures using Meta Batch API
// The Batch API allows up to 50 requests per call, drastically reducing rate-limit hits
async function fetchVideoData(
  videoIds: string[],
  accessToken: string,
  timeoutMs: number = 25000
): Promise<Map<string, { source: string | null; picture: string | null }>> {
  const videoDataMap = new Map<string, { source: string | null; picture: string | null }>();
  
  if (videoIds.length === 0) return videoDataMap;

  const batchSize = 50; // Meta Batch API max
  const startTime = Date.now();

  for (let i = 0; i < videoIds.length; i += batchSize) {
    // Timeout guard
    if (Date.now() - startTime > timeoutMs) {
      console.warn(`Video batch fetch timeout after ${i} videos (${timeoutMs}ms limit)`);
      break;
    }

    const batch = videoIds.slice(i, i + batchSize);
    
    // Build batch request body
    const batchRequests = batch.map((vid) => ({
      method: "GET",
      relative_url: `${vid}?fields=source,picture`,
    }));

    try {
      const res = await fetch(`https://graph.facebook.com/v21.0/`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `access_token=${encodeURIComponent(accessToken)}&batch=${encodeURIComponent(JSON.stringify(batchRequests))}`,
      });
      
      const batchResults = await res.json();
      
      if (!Array.isArray(batchResults)) {
        console.warn(`Batch API returned non-array response:`, typeof batchResults);
        continue;
      }

      for (let j = 0; j < batchResults.length; j++) {
        const vid = batch[j];
        const result = batchResults[j];
        
        if (result.code === 200) {
          try {
            const body = JSON.parse(result.body);
            const source = body.source || null;
            const picture = body.picture || null;
            
            if (i === 0 && j < 3) {
              console.log(`Video ${vid}: source=${source ? 'YES(' + source.substring(0, 60) + '...)' : 'NO'}, picture=${picture ? 'YES' : 'NO'}`);
            }
            
            videoDataMap.set(vid, { source, picture });
          } catch {
            console.warn(`Failed to parse response for video ${vid}`);
            videoDataMap.set(vid, { source: null, picture: null });
          }
        } else {
          const errorBody = result.body ? JSON.parse(result.body) : {};
          console.warn(`Video ${vid} error (${result.code}): ${errorBody?.error?.message || 'unknown'}`);
          videoDataMap.set(vid, { source: null, picture: null });
        }
      }
      
      console.log(`Batch ${Math.floor(i / batchSize) + 1}: processed ${batch.length} videos (total: ${videoDataMap.size})`);
      
      // Small delay between batch calls to be nice to rate limits
      if (i + batchSize < videoIds.length) {
        await new Promise(r => setTimeout(r, 500));
      }
    } catch (e) {
      console.error(`Batch request error at offset ${i}:`, e);
    }
  }

  return videoDataMap;
}

Deno.serve(async (req) => {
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
      .in("status", ["connected", "syncing", "error"])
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

    // Get ad accounts to sync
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

    console.log(`=== SYNC CREATIVES ===`);
    console.log(`App Account ID: ${accountId}`);
    console.log(`Syncing ${adAccountIds.length} ad account(s):`, adAccountIds.map(a => a.id));

    const accessToken = credentials.access_token;
    console.log(`Date range: ${dateFrom} to ${dateTo}`);

    // Step 1: Fetch all ads with creative info from ALL ad accounts
    const adInfoMap = new Map<string, AdInfo>();

    for (const adAccount of adAccountIds) {
      const adAccountId = adAccount.id.startsWith("act_") ? adAccount.id : `act_${adAccount.id}`;
      console.log(`Fetching ads for ad account: ${adAccount.id}`);

      // Request creative with image_url, thumbnail_url with thumbnail_width for higher res
      const adsUrl = `https://graph.facebook.com/v21.0/${adAccountId}/ads?fields=id,name,adset_id,adset{name},campaign_id,campaign{name},effective_status,creative{id,thumbnail_url,object_type,video_id,image_url}&thumbnail_width=720&effective_status=["ACTIVE","PAUSED"]&limit=100&access_token=${accessToken}`;

      let accountAds: any[] = [];
      try {
        accountAds = await fetchAllPages(adsUrl);
      } catch (e) {
        console.error(`Error fetching ads for ${adAccount.id}:`, e);
        continue;
      }

      console.log(`  → ${accountAds.length} ads from ${adAccount.id}`);

      for (const ad of accountAds) {
        const creative = ad.creative;
        const thumbnailUrl = creative?.thumbnail_url || null;
        const format = mapObjectType(creative?.object_type);
        const videoId = creative?.video_id || null;
        const imageUrl = creative?.image_url || null;

        adInfoMap.set(ad.id, {
          id: ad.id,
          name: ad.name,
          adset_id: ad.adset_id,
          adset_name: ad.adset?.name || "",
          campaign_id: ad.campaign_id,
          campaign_name: ad.campaign?.name || "",
          thumbnail_url: thumbnailUrl,
          video_source_url: null,
          image_url: imageUrl,
          format,
          video_id: videoId,
          effective_status: ad.effective_status || "UNKNOWN",
        });
      }
    }

    console.log(`Found ${adInfoMap.size} ads with metadata`);

    // Step 2: Fetch video source URLs and high-res pictures for video ads
    const videoIds = new Set<string>();
    for (const [, adInfo] of adInfoMap) {
      if (adInfo.video_id) videoIds.add(adInfo.video_id);
    }

    console.log(`Fetching source/picture for ${videoIds.size} unique videos`);

    const videoDataMap = await fetchVideoData(Array.from(videoIds), accessToken, 20000);

    console.log(`Got video data for ${videoDataMap.size} videos`);

    // Debug: count how many have source vs picture
    let withSource = 0, withPicture = 0;
    for (const [vid, vd] of videoDataMap) {
      if (vd.source) withSource++;
      if (vd.picture) withPicture++;
    }
    console.log(`Video data breakdown: ${withSource} with source, ${withPicture} with picture`);

    // Map video data back to ad info
    let mappedCount = 0;
    for (const [, adInfo] of adInfoMap) {
      if (adInfo.video_id) {
        if (videoDataMap.has(adInfo.video_id)) {
          const vd = videoDataMap.get(adInfo.video_id)!;
          if (vd.source) {
            adInfo.video_source_url = vd.source;
            mappedCount++;
          }
          // Use high-res picture from video endpoint as thumbnail if available
          if (vd.picture) {
            adInfo.thumbnail_url = vd.picture;
          }
        }
        // Fallback: if no direct .mp4 source, use Facebook embed player URL
        if (!adInfo.video_source_url) {
          adInfo.video_source_url = `https://www.facebook.com/plugins/video.php?href=https://www.facebook.com/facebook/videos/${adInfo.video_id}/&show_text=false&autoplay=false`;
          console.log(`Video ${adInfo.video_id}: using embed fallback`);
        }
      }
    }
    console.log(`Mapped video_source_url to ${mappedCount} ads`);

    // Step 3: Fetch insights in date chunks
    const dateChunks = getDateChunks(dateFrom, dateTo, 7);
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
          continue;
        }

        for (const row of chunkData) {
          const rowDate = row.date_start || chunk.from;
          const adInfo = adInfoMap.get(row.ad_id);

          const actions = row.actions || [];
          const actionValues = row.action_values || [];
          const videoActions = row.video_play_actions || [];

          const linkClicks = actions.find((a: any) => a.action_type === "link_click")?.value || 0;
          const landingPageViews = actions.find((a: any) => a.action_type === "landing_page_view")?.value || 0;
          
          const purchaseAction = actions.find((a: any) => 
            a.action_type === "purchase" || 
            a.action_type === "omni_purchase" ||
            a.action_type === "onsite_conversion.purchase" ||
            a.action_type === "offsite_conversion.fb_pixel_purchase"
          );
          const purchases = purchaseAction?.value || 0;
          
          const revenueAction = actionValues.find((a: any) => 
            a.action_type === "purchase" || 
            a.action_type === "omni_purchase" ||
            a.action_type === "onsite_conversion.purchase" ||
            a.action_type === "offsite_conversion.fb_pixel_purchase"
          );
          const revenue = revenueAction?.value || 0;
          
          const video3sFromActions = actions.find((a: any) => a.action_type === "video_view")?.value || 0;
          const videoPlays = videoActions.find((a: any) => a.action_type === "video_view")?.value || video3sFromActions;
          const video3s = video3sFromActions || videoPlays;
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
      }
    }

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
          image_url: insight.image_url,
          format: insight.format,
          effective_status: adInfo?.effective_status || null,
        };
      });

      const { error: upsertError } = await supabase
        .from("meta_ad_insights")
        .upsert(upsertData, { onConflict: "account_id,ad_id,date", count: "exact" });

      if (!upsertError) {
        recordsSynced += batch.length;
      } else {
        console.warn(`Batch upsert error:`, upsertError.message);
      }
    }

    console.log(`Synced ${recordsSynced} records to database`);

    // Clean up old data (retention: 90 days)
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - 90);
    const cutoffDateStr = cutoffDate.toISOString().split('T')[0];

    const { error: deleteError, count: deletedCount } = await supabase
      .from("meta_ad_insights")
      .delete({ count: "exact" })
      .eq("account_id", accountId)
      .lt("date", cutoffDateStr);

    if (deleteError) {
      console.warn(`Failed to clean up old records:`, deleteError.message);
    } else if (deletedCount && deletedCount > 0) {
      console.log(`Cleaned up ${deletedCount} records older than 90 days`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        recordsSynced,
        totalAds: adInfoMap.size,
        totalInsights: insights.length,
        videosProcessed: videoDataMap.size,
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
