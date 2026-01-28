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
  // Fetch reach, profile_views, website_clicks insights
  const metricsUrl = `https://graph.facebook.com/v24.0/${instagramBusinessId}/insights`;
  const params = new URLSearchParams({
    metric: "reach,profile_views,website_clicks",
    period: "day",
    since: Math.floor(startDate.getTime() / 1000).toString(),
    until: Math.floor(endDate.getTime() / 1000).toString(),
    access_token: accessToken,
  });

  console.log("Fetching Instagram insights:", metricsUrl);

  const metricsResponse = await fetch(`${metricsUrl}?${params}`);
  const metricsData = await metricsResponse.json();

  if (metricsData.error) {
    console.error("Instagram API error:", metricsData.error);
    throw new Error(metricsData.error.message || "Failed to fetch Instagram insights");
  }

  // Aggregate daily values for the period
  let totalReach = 0;
  let totalProfileViews = 0;
  let totalWebsiteClicks = 0;

  if (metricsData.data) {
    for (const metric of metricsData.data) {
      const values = metric.values || [];
      const sum = values.reduce((acc: number, v: { value: number }) => acc + (v.value || 0), 0);
      
      switch (metric.name) {
        case "reach":
          totalReach = sum;
          break;
        case "profile_views":
          totalProfileViews = sum;
          break;
        case "website_clicks":
          totalWebsiteClicks = sum;
          break;
      }
    }
  }

  // Fetch follower demographics/count (lifetime metric)
  const followerUrl = `https://graph.facebook.com/v24.0/${instagramBusinessId}`;
  const followerParams = new URLSearchParams({
    fields: "followers_count",
    access_token: accessToken,
  });

  const followerResponse = await fetch(`${followerUrl}?${followerParams}`);
  const followerData = await followerResponse.json();

  const followerCount = followerData.followers_count || 0;

  // Fetch follows and unfollows (only available for last 30 days)
  const demographicsUrl = `https://graph.facebook.com/v24.0/${instagramBusinessId}/insights`;
  const demographicsParams = new URLSearchParams({
    metric: "follower_count",
    period: "day",
    since: Math.floor(startDate.getTime() / 1000).toString(),
    until: Math.floor(endDate.getTime() / 1000).toString(),
    access_token: accessToken,
  });

  let follows = 0;
  let unfollows = 0;

  try {
    const demographicsResponse = await fetch(`${demographicsUrl}?${demographicsParams}`);
    const demographicsData = await demographicsResponse.json();

    if (demographicsData.data) {
      const followerMetric = demographicsData.data.find((m: any) => m.name === "follower_count");
      if (followerMetric?.values && followerMetric.values.length >= 2) {
        // Calculate net change
        const firstValue = followerMetric.values[0]?.value || 0;
        const lastValue = followerMetric.values[followerMetric.values.length - 1]?.value || 0;
        const netChange = lastValue - firstValue;
        
        // Estimate follows/unfollows (we only have net change)
        // This is an approximation since Instagram doesn't provide separate follow/unfollow counts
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
    console.log("Could not fetch follower demographics:", e);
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
