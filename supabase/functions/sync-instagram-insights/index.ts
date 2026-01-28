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
}

async function getInstagramInsights(
  accessToken: string,
  instagramBusinessId: string,
  startDate: Date,
  endDate: Date
): Promise<InstagramInsightsData> {
  // Use the correct Instagram Graph API metrics for v21.0+
  // Valid metrics: reach, follower_count, profile_views, website_clicks, accounts_engaged, total_interactions
  const metricsUrl = `https://graph.facebook.com/v21.0/${instagramBusinessId}/insights`;
  
  // Instagram API requires metric_type=total_value for some metrics
  const params = new URLSearchParams({
    metric: "reach,profile_views,website_clicks,total_interactions",
    period: "day",
    metric_type: "total_value",
    since: Math.floor(startDate.getTime() / 1000).toString(),
    until: Math.floor(endDate.getTime() / 1000).toString(),
    access_token: accessToken,
  });

  console.log("Fetching Instagram insights for period:", startDate.toISOString(), "to", endDate.toISOString());

  const metricsResponse = await fetch(`${metricsUrl}?${params}`);
  const metricsData = await metricsResponse.json();

  if (metricsData.error) {
    console.error("Instagram API error:", metricsData.error);
    
    // Check for specific permission errors
    if (metricsData.error.code === 10) {
      throw new Error("Permissão negada. Reconecte o Meta Ads para autorizar acesso ao Instagram Insights.");
    }
    if (metricsData.error.code === 100) {
      throw new Error("Instagram Business ID inválido ou sem permissão de acesso.");
    }
    
    throw new Error(metricsData.error.message || "Failed to fetch Instagram insights");
  }

  // Aggregate values for the period
  let totalReach = 0;
  let totalProfileViews = 0;
  let totalWebsiteClicks = 0;

  if (metricsData.data) {
    for (const metric of metricsData.data) {
      // Handle both single value and array of values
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
        case "profile_views":
          totalProfileViews = sum;
          break;
        case "total_interactions":
          // Use total_interactions as a proxy for engagement/clicks
          totalWebsiteClicks = sum;
          break;
      }
    }
  }

  console.log("Aggregated metrics:", { totalReach, totalProfileViews, totalWebsiteClicks });

  // Fetch current follower count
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

  // Try to get follower growth data
  let follows = 0;
  let unfollows = 0;

  try {
    // Try follower_count metric for growth tracking
    const growthParams = new URLSearchParams({
      metric: "follower_count",
      period: "day",
      since: Math.floor(startDate.getTime() / 1000).toString(),
      until: Math.floor(endDate.getTime() / 1000).toString(),
      access_token: accessToken,
    });

    const growthResponse = await fetch(`${metricsUrl}?${growthParams}`);
    const growthData = await growthResponse.json();

    if (growthData.data && growthData.data.length > 0) {
      const followerMetric = growthData.data.find((m: any) => m.name === "follower_count");
      if (followerMetric?.values && followerMetric.values.length >= 2) {
        const firstValue = followerMetric.values[0]?.value || 0;
        const lastValue = followerMetric.values[followerMetric.values.length - 1]?.value || 0;
        const netChange = lastValue - firstValue;
        
        if (netChange >= 0) {
          follows = netChange;
          unfollows = 0;
        } else {
          follows = 0;
          unfollows = Math.abs(netChange);
        }
      }
    }
  } catch (e) {
    console.log("Could not fetch follower growth data:", e);
  }

  return {
    reach: totalReach,
    profile_views: totalProfileViews,
    website_clicks: totalWebsiteClicks,
    follower_count: followerCount,
    follows,
    unfollows,
  };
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
          updated_at: new Date().toISOString(),
        },
        { onConflict: "account_id,year,month" }
      );

    if (upsertError) {
      console.error("Error upserting social data:", upsertError);
      throw new Error(upsertError.message);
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
