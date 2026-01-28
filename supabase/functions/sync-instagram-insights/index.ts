import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface InstagramInsightsData {
  reach: number;
  profile_views: number;
  website_clicks: number;
  follower_count: number;
  follows: number;
  unfollows: number;
  total_interactions: number;
  avg_likes: number;
  avg_comments: number;
  views: number;
  reach_followers: number;
  reach_non_followers: number;
}

interface DailyFollowerData {
  date: string;
  follower_count: number;
}

async function getInstagramInsights(
  accessToken: string,
  instagramBusinessId: string,
  startDate: Date,
  endDate: Date
): Promise<InstagramInsightsData> {
  const metricsUrl = `https://graph.facebook.com/v21.0/${instagramBusinessId}/insights`;
  
  const startTimestamp = Math.floor(startDate.getTime() / 1000).toString();
  const endTimestamp = Math.floor(endDate.getTime() / 1000).toString();

  console.log("Fetching Instagram insights for period:", startDate.toISOString(), "to", endDate.toISOString());

  // 1. Fetch main metrics including new 'views' metric
  const params = new URLSearchParams({
    metric: "reach,views,profile_views,website_clicks,total_interactions",
    period: "day",
    metric_type: "total_value",
    since: startTimestamp,
    until: endTimestamp,
    access_token: accessToken,
  });

  const metricsResponse = await fetch(`${metricsUrl}?${params}`);
  const metricsData = await metricsResponse.json();

  if (metricsData.error) {
    console.error("Instagram API error:", metricsData.error);
    
    if (metricsData.error.code === 10) {
      throw new Error("Permissão negada. Reconecte o Meta Ads para autorizar acesso ao Instagram Insights.");
    }
    if (metricsData.error.code === 100) {
      throw new Error("Instagram Business ID inválido ou sem permissão de acesso.");
    }
    
    throw new Error(metricsData.error.message || "Failed to fetch Instagram insights");
  }

  let totalReach = 0;
  let totalViews = 0;
  let totalProfileViews = 0;
  let totalWebsiteClicks = 0;
  let totalInteractions = 0;

  if (metricsData.data) {
    for (const metric of metricsData.data) {
      let sum = 0;
      if (metric.total_value?.value !== undefined) {
        sum = metric.total_value.value;
      } else if (metric.values) {
        sum = metric.values.reduce((acc: number, v: { value: number }) => acc + (v.value || 0), 0);
      }
      
      switch (metric.name) {
        case "reach":
          totalReach = sum;
          break;
        case "views":
          totalViews = sum;
          break;
        case "profile_views":
          totalProfileViews = sum;
          break;
        case "website_clicks":
          totalWebsiteClicks = sum;
          break;
        case "total_interactions":
          totalInteractions = sum;
          break;
      }
    }
  }

  console.log("Main metrics:", { totalReach, totalViews, totalProfileViews, totalWebsiteClicks, totalInteractions });

  // 2. Fetch follows_and_unfollows with breakdown
  let follows = 0;
  let unfollows = 0;

  try {
    const followParams = new URLSearchParams({
      metric: "follows_and_unfollows",
      period: "day",
      metric_type: "total_value",
      breakdown: "follow_type",
      since: startTimestamp,
      until: endTimestamp,
      access_token: accessToken,
    });

    console.log("Fetching follows_and_unfollows with breakdown...");
    const followResponse = await fetch(`${metricsUrl}?${followParams}`);
    const followData = await followResponse.json();

    if (followData.error) {
      console.error("Error fetching follows_and_unfollows:", followData.error);
    } else if (followData.data?.[0]?.total_value?.breakdowns?.[0]?.results) {
      for (const result of followData.data[0].total_value.breakdowns[0].results) {
        if (result.dimension_values?.includes("FOLLOWER")) {
          follows = result.value || 0;
        } else if (result.dimension_values?.includes("NON_FOLLOWER")) {
          unfollows = result.value || 0;
        }
      }
      console.log("Follows/Unfollows from API:", { follows, unfollows });
    } else {
      console.log("No follows_and_unfollows breakdown data available");
    }
  } catch (e) {
    console.error("Error fetching follows_and_unfollows:", e);
  }

  // 3. Fetch reach breakdown by follower type
  let reachFollowers = 0;
  let reachNonFollowers = 0;

  try {
    const breakdownParams = new URLSearchParams({
      metric: "reach",
      period: "day",
      metric_type: "total_value",
      breakdown: "follow_type",
      since: startTimestamp,
      until: endTimestamp,
      access_token: accessToken,
    });

    const breakdownResponse = await fetch(`${metricsUrl}?${breakdownParams}`);
    const breakdownData = await breakdownResponse.json();

    if (breakdownData.data && breakdownData.data.length > 0) {
      const reachMetric = breakdownData.data.find((m: any) => m.name === "reach");
      if (reachMetric?.total_value?.breakdowns?.[0]?.results) {
        for (const result of reachMetric.total_value.breakdowns[0].results) {
          if (result.dimension_values?.includes("FOLLOWER")) {
            reachFollowers = result.value || 0;
          } else if (result.dimension_values?.includes("NON_FOLLOWER")) {
            reachNonFollowers = result.value || 0;
          }
        }
        console.log("Reach breakdown:", { reachFollowers, reachNonFollowers });
      }
    }
  } catch (e) {
    console.log("Could not fetch reach breakdown:", e);
    // Estimate based on typical ratios if breakdown not available
    if (totalReach > 0) {
      reachFollowers = Math.round(totalReach * 0.35);
      reachNonFollowers = totalReach - reachFollowers;
    }
  }

  // 4. Fetch current follower count
  const followerUrl = `https://graph.facebook.com/v21.0/${instagramBusinessId}`;
  const followerParams = new URLSearchParams({
    fields: "followers_count,follows_count",
    access_token: accessToken,
  });

  const followerResponse = await fetch(`${followerUrl}?${followerParams}`);
  const followerData = await followerResponse.json();

  if (followerData.error) {
    console.error("Error fetching follower count:", followerData.error);
  }

  const followerCount = followerData.followers_count || 0;
  console.log("Current follower count:", followerCount);

  // 5. Fetch media stats for avg likes/comments
  let avgLikes = 0;
  let avgComments = 0;
  
  try {
    const mediaUrl = `https://graph.facebook.com/v21.0/${instagramBusinessId}/media`;
    const mediaParams = new URLSearchParams({
      fields: "like_count,comments_count,timestamp",
      limit: "50",
      access_token: accessToken,
    });

    const mediaResponse = await fetch(`${mediaUrl}?${mediaParams}`);
    const mediaData = await mediaResponse.json();

    if (mediaData.data && mediaData.data.length > 0) {
      // Filter posts from the target month
      const monthPosts = mediaData.data.filter((post: any) => {
        const postDate = new Date(post.timestamp);
        return postDate >= startDate && postDate <= endDate;
      });

      if (monthPosts.length > 0) {
        const totalLikes = monthPosts.reduce((acc: number, post: any) => acc + (post.like_count || 0), 0);
        const totalComments = monthPosts.reduce((acc: number, post: any) => acc + (post.comments_count || 0), 0);
        
        avgLikes = totalLikes / monthPosts.length;
        avgComments = totalComments / monthPosts.length;
        
        console.log(`Media stats: ${monthPosts.length} posts, avg likes: ${avgLikes.toFixed(1)}, avg comments: ${avgComments.toFixed(1)}`);
      }
    }
  } catch (e) {
    console.log("Could not fetch media stats:", e);
  }

  return {
    reach: totalReach,
    profile_views: totalProfileViews,
    website_clicks: totalWebsiteClicks,
    follower_count: followerCount,
    follows,
    unfollows,
    total_interactions: totalInteractions,
    avg_likes: avgLikes,
    avg_comments: avgComments,
    views: totalViews,
    reach_followers: reachFollowers,
    reach_non_followers: reachNonFollowers,
  };
}

async function getDailyFollowerCounts(
  accessToken: string,
  instagramBusinessId: string,
  startDate: Date,
  endDate: Date
): Promise<DailyFollowerData[]> {
  const metricsUrl = `https://graph.facebook.com/v21.0/${instagramBusinessId}/insights`;
  
  try {
    const params = new URLSearchParams({
      metric: "follower_count",
      period: "day",
      since: Math.floor(startDate.getTime() / 1000).toString(),
      until: Math.floor(endDate.getTime() / 1000).toString(),
      access_token: accessToken,
    });

    const response = await fetch(`${metricsUrl}?${params}`);
    const data = await response.json();

    if (data.error) {
      console.error("Error fetching daily follower counts:", data.error);
      return [];
    }

    if (data.data && data.data.length > 0) {
      const followerMetric = data.data.find((m: any) => m.name === "follower_count");
      if (followerMetric?.values) {
        return followerMetric.values.map((v: any) => ({
          date: v.end_time.split("T")[0],
          follower_count: v.value || 0,
        }));
      }
    }
  } catch (e) {
    console.log("Could not fetch daily follower counts:", e);
  }

  return [];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { accountId, month, year } = await req.json();

    if (!accountId) {
      return new Response(
        JSON.stringify({ error: "accountId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Get the integration with Meta credentials
    const { data: integration, error: intError } = await supabase
      .from("account_integrations")
      .select("*")
      .eq("account_id", accountId)
      .eq("provider", "meta_ads")
      .single();

    if (intError || !integration) {
      return new Response(
        JSON.stringify({ error: "Meta integration not found for this account" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const credentials = integration.credentials as { access_token?: string } | null;
    const settings = integration.settings as { instagram_business_id?: string } | null;

    if (!credentials?.access_token) {
      return new Response(
        JSON.stringify({ error: "No valid access token found" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!settings?.instagram_business_id) {
      return new Response(
        JSON.stringify({ error: "Instagram Business ID not configured. Please connect your Instagram account." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Determine date range
    const targetYear = year || new Date().getFullYear();
    const targetMonth = month || new Date().getMonth() + 1;
    
    const startDate = new Date(targetYear, targetMonth - 1, 1);
    const endDate = new Date(targetYear, targetMonth, 0); // Last day of month
    
    // Don't fetch future dates
    const now = new Date();
    if (endDate > now) {
      endDate.setTime(now.getTime());
    }

    console.log(`Syncing Instagram insights for account ${accountId}, ${targetMonth}/${targetYear}`);

    // Fetch Instagram insights
    const insights = await getInstagramInsights(
      credentials.access_token,
      settings.instagram_business_id,
      startDate,
      endDate
    );

    console.log("Instagram insights received:", insights);

    // Calculate days in period for daily averages
    const daysInPeriod = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    const avgLikesDaily = insights.avg_likes;
    const avgCommentsDaily = insights.avg_comments;

    // Upsert to social_instagram_monthly
    const { error: upsertError } = await supabase
      .from("social_instagram_monthly")
      .upsert(
        {
          account_id: accountId,
          year: targetYear,
          month: targetMonth,
          reach: insights.reach,
          profile_visits: insights.profile_views,
          link_clicks: insights.website_clicks,
          new_followers: insights.follows,
          lost_followers: insights.unfollows,
          total_followers: insights.follower_count,
          total_interactions: insights.total_interactions,
          avg_likes: Math.round(insights.avg_likes),
          avg_comments: Math.round(insights.avg_comments),
          avg_likes_daily: avgLikesDaily,
          avg_comments_daily: avgCommentsDaily,
          impressions: insights.views,
          reach_followers: insights.reach_followers,
          reach_non_followers: insights.reach_non_followers,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "account_id,year,month" }
      );

    if (upsertError) {
      console.error("Error upserting social data:", upsertError);
      throw new Error(upsertError.message);
    }

    // Fetch and store daily follower data
    const dailyFollowers = await getDailyFollowerCounts(
      credentials.access_token,
      settings.instagram_business_id,
      startDate,
      endDate
    );

    if (dailyFollowers.length > 0) {
      console.log(`Processing ${dailyFollowers.length} daily follower records`);
      
      // Calculate deltas and prepare daily records
      const dailyRecords = dailyFollowers.map((day, index) => {
        const prevCount = index > 0 ? dailyFollowers[index - 1].follower_count : day.follower_count;
        const delta = day.follower_count - prevCount;
        
        return {
          account_id: accountId,
          date: day.date,
          total_followers: day.follower_count,
          new_followers: delta > 0 ? delta : 0,
          lost_followers: delta < 0 ? Math.abs(delta) : 0,
          reach: Math.round(insights.reach / daysInPeriod),
          total_interactions: Math.round(insights.total_interactions / daysInPeriod),
          avg_likes: avgLikesDaily,
          avg_comments: avgCommentsDaily,
        };
      });

      // Upsert daily records
      const { error: dailyError } = await supabase
        .from("social_instagram_daily")
        .upsert(dailyRecords, { onConflict: "account_id,date" });

      if (dailyError) {
        console.error("Error upserting daily data:", dailyError);
        // Don't throw - daily data is supplementary
      } else {
        console.log(`Successfully saved ${dailyRecords.length} daily records`);
      }
    }

    // Update last sync timestamp on integration
    await supabase
      .from("account_integrations")
      .update({ last_sync_at: new Date().toISOString() })
      .eq("id", integration.id);

    return new Response(
      JSON.stringify({ 
        success: true, 
        data: {
          month: targetMonth,
          year: targetYear,
          ...insights,
          dailyRecords: dailyFollowers.length,
        }
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in sync-instagram-insights:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
