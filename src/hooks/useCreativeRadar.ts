import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { subDays, format, startOfDay, endOfDay } from "date-fns";

/**
 * Upgrade Meta CDN thumbnail URL from 64x64 to 720x720.
 * The `stp` query param contains resolution like `p64x64`.
 */
function upgradeThumbResolution(url: string | null): string | null {
  if (!url) return null;
  return url.replace(/p\d+x\d+/g, 'p720x720');
}

export interface Creative {
  ad_id: string;
  ad_name: string;
  adset_id: string;
  adset_name: string;
  campaign_id: string;
  campaign_name: string;
  format: string | null;
  template_tag: string | null;
  thumbnail_url: string | null;
  video_source_url: string | null;
  image_url: string | null;
  effective_status: string | null;
  // Raw metrics
  spend: number;
  impressions: number;
  clicks: number;
  link_clicks: number;
  landing_page_views: number;
  purchases: number;
  revenue: number;
  reach: number;
  video_plays: number;
  video_plays_3s: number;
  thruplays: number;
  // Calculated metrics
  ctr_all: number;
  ctr_link: number;
  tsr: number;
  roas: number;
  cpa: number;
  connect_rate: number;
  conv_rate: number;
  video_play_rate: number;
  video_3s_rate: number;
  thruplay_rate: number;
}

export interface CreativeRadarSummary {
  ctrLink: number;
  tsrAvg: number;
  roasAvg: number;
  revenue: number;
  purchases: number;
  spend: number;
  // Deltas vs previous period
  ctrLinkDelta: number;
  tsrDelta: number;
  roasDelta: number;
  revenueDelta: number;
  purchasesDelta: number;
}

export interface Campaign {
  id: string;
  name: string;
}

export interface Adset {
  id: string;
  name: string;
  campaignId: string;
}

interface UseCreativeRadarOptions {
  days?: number;
  campaignId?: string | null;
  adsetId?: string | null;
}

function calculateDerivedMetrics(raw: {
  impressions: number;
  clicks: number;
  link_clicks: number;
  landing_page_views: number;
  spend: number;
  revenue: number;
  purchases: number;
  video_plays: number;
  video_plays_3s: number;
  thruplays: number;
}) {
  const { impressions, clicks, link_clicks, landing_page_views, spend, revenue, purchases, video_plays, video_plays_3s, thruplays } = raw;
  
  return {
    ctr_all: impressions > 0 ? (clicks / impressions) * 100 : 0,
    ctr_link: impressions > 0 ? (link_clicks / impressions) * 100 : 0,
    tsr: impressions > 0 ? (video_plays_3s / impressions) * 100 : 0,
    roas: spend > 0 ? revenue / spend : 0,
    cpa: purchases > 0 ? spend / purchases : 0,
    connect_rate: link_clicks > 0 ? (landing_page_views / link_clicks) * 100 : 0,
    conv_rate: link_clicks > 0 ? (purchases / link_clicks) * 100 : 0,
    video_play_rate: impressions > 0 ? (video_plays / impressions) * 100 : 0,
    video_3s_rate: impressions > 0 ? (video_plays_3s / impressions) * 100 : 0,
    thruplay_rate: impressions > 0 ? (thruplays / impressions) * 100 : 0,
  };
}

function calculateDelta(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

export function useCreativeRadar(options: UseCreativeRadarOptions = {}) {
  const { currentAccount } = useApp();
  const accountId = currentAccount?.id;
  const { days = 30, campaignId = null, adsetId = null } = options;

  const endDate = endOfDay(new Date());
  const startDate = startOfDay(subDays(new Date(), days - 1));
  const prevEndDate = startOfDay(subDays(startDate, 1));
  const prevStartDate = startOfDay(subDays(prevEndDate, days - 1));

  return useQuery({
    queryKey: ["creative-radar", accountId, days, campaignId, adsetId],
    queryFn: async () => {
      if (!accountId) return null;

      // Fetch current period data
      let currentQuery = supabase
        .from("meta_ad_insights")
        .select("*")
        .eq("account_id", accountId)
        .gte("date", format(startDate, "yyyy-MM-dd"))
        .lte("date", format(endDate, "yyyy-MM-dd"));

      if (campaignId) {
        currentQuery = currentQuery.eq("campaign_id", campaignId);
      }
      if (adsetId) {
        currentQuery = currentQuery.eq("adset_id", adsetId);
      }

      const { data: currentData, error: currentError } = await currentQuery;

      if (currentError) throw currentError;

      // Fetch previous period data for comparison
      let prevQuery = supabase
        .from("meta_ad_insights")
        .select("*")
        .eq("account_id", accountId)
        .gte("date", format(prevStartDate, "yyyy-MM-dd"))
        .lte("date", format(prevEndDate, "yyyy-MM-dd"));

      if (campaignId) {
        prevQuery = prevQuery.eq("campaign_id", campaignId);
      }
      if (adsetId) {
        prevQuery = prevQuery.eq("adset_id", adsetId);
      }

      const { data: prevData } = await prevQuery;

      // Aggregate by ad_id for current period
      const adMap = new Map<string, Creative>();
      const campaignMap = new Map<string, Campaign>();
      const adsetMap = new Map<string, Adset>();

      for (const row of currentData || []) {
        // Track campaigns and adsets
        if (row.campaign_id && row.campaign_name) {
          campaignMap.set(row.campaign_id, { id: row.campaign_id, name: row.campaign_name });
        }
        if (row.adset_id && row.adset_name && row.campaign_id) {
          adsetMap.set(row.adset_id, { id: row.adset_id, name: row.adset_name, campaignId: row.campaign_id });
        }

        const existing = adMap.get(row.ad_id);
        if (existing) {
          // Sum metrics
          existing.spend += Number(row.spend) || 0;
          existing.impressions += Number(row.impressions) || 0;
          existing.clicks += Number(row.clicks) || 0;
          existing.link_clicks += Number(row.link_clicks) || 0;
          existing.landing_page_views += Number(row.landing_page_views) || 0;
          existing.purchases += Number(row.purchases) || 0;
          existing.revenue += Number(row.revenue) || 0;
          existing.reach += Number(row.reach) || 0;
          existing.video_plays += Number(row.video_plays) || 0;
          existing.video_plays_3s += Number(row.video_plays_3s) || 0;
          existing.thruplays += Number(row.thruplays) || 0;
        } else {
          adMap.set(row.ad_id, {
            ad_id: row.ad_id,
            ad_name: row.ad_name || row.ad_id,
            adset_id: row.adset_id || "",
            adset_name: row.adset_name || "",
            campaign_id: row.campaign_id || "",
            campaign_name: row.campaign_name || "",
            format: row.format,
            template_tag: row.template_tag,
            thumbnail_url: upgradeThumbResolution(row.thumbnail_url),
            video_source_url: row.video_source_url || null,
            image_url: row.image_url || null,
            effective_status: row.effective_status || null,
            spend: Number(row.spend) || 0,
            impressions: Number(row.impressions) || 0,
            clicks: Number(row.clicks) || 0,
            link_clicks: Number(row.link_clicks) || 0,
            landing_page_views: Number(row.landing_page_views) || 0,
            purchases: Number(row.purchases) || 0,
            revenue: Number(row.revenue) || 0,
            reach: Number(row.reach) || 0,
            video_plays: Number(row.video_plays) || 0,
            video_plays_3s: Number(row.video_plays_3s) || 0,
            thruplays: Number(row.thruplays) || 0,
            // Placeholder calculated metrics
            ctr_all: 0,
            ctr_link: 0,
            tsr: 0,
            roas: 0,
            cpa: 0,
            connect_rate: 0,
            conv_rate: 0,
            video_play_rate: 0,
            video_3s_rate: 0,
            thruplay_rate: 0,
          });
        }
      }

      // Calculate derived metrics for each ad
      const creatives: Creative[] = [];
      for (const [, creative] of adMap) {
        const derived = calculateDerivedMetrics(creative);
        creatives.push({ ...creative, ...derived });
      }

      // Sort by spend descending
      creatives.sort((a, b) => b.spend - a.spend);

      // Calculate summary totals
      const totals = creatives.reduce(
        (acc, c) => ({
          spend: acc.spend + c.spend,
          impressions: acc.impressions + c.impressions,
          clicks: acc.clicks + c.clicks,
          link_clicks: acc.link_clicks + c.link_clicks,
          landing_page_views: acc.landing_page_views + c.landing_page_views,
          purchases: acc.purchases + c.purchases,
          revenue: acc.revenue + c.revenue,
          video_plays_3s: acc.video_plays_3s + c.video_plays_3s,
        }),
        { spend: 0, impressions: 0, clicks: 0, link_clicks: 0, landing_page_views: 0, purchases: 0, revenue: 0, video_plays_3s: 0 }
      );

      // Calculate previous period totals
      const prevTotals = (prevData || []).reduce(
        (acc, row) => ({
          spend: acc.spend + (Number(row.spend) || 0),
          impressions: acc.impressions + (Number(row.impressions) || 0),
          link_clicks: acc.link_clicks + (Number(row.link_clicks) || 0),
          purchases: acc.purchases + (Number(row.purchases) || 0),
          revenue: acc.revenue + (Number(row.revenue) || 0),
          video_plays_3s: acc.video_plays_3s + (Number(row.video_plays_3s) || 0),
        }),
        { spend: 0, impressions: 0, link_clicks: 0, purchases: 0, revenue: 0, video_plays_3s: 0 }
      );

      const currentCtrLink = totals.impressions > 0 ? (totals.link_clicks / totals.impressions) * 100 : 0;
      const currentTsr = totals.impressions > 0 ? (totals.video_plays_3s / totals.impressions) * 100 : 0;
      const currentRoas = totals.spend > 0 ? totals.revenue / totals.spend : 0;

      const prevCtrLink = prevTotals.impressions > 0 ? (prevTotals.link_clicks / prevTotals.impressions) * 100 : 0;
      const prevTsr = prevTotals.impressions > 0 ? (prevTotals.video_plays_3s / prevTotals.impressions) * 100 : 0;
      const prevRoas = prevTotals.spend > 0 ? prevTotals.revenue / prevTotals.spend : 0;

      const summary: CreativeRadarSummary = {
        ctrLink: currentCtrLink,
        tsrAvg: currentTsr,
        roasAvg: currentRoas,
        revenue: totals.revenue,
        purchases: totals.purchases,
        spend: totals.spend,
        ctrLinkDelta: calculateDelta(currentCtrLink, prevCtrLink),
        tsrDelta: calculateDelta(currentTsr, prevTsr),
        roasDelta: calculateDelta(currentRoas, prevRoas),
        revenueDelta: calculateDelta(totals.revenue, prevTotals.revenue),
        purchasesDelta: calculateDelta(totals.purchases, prevTotals.purchases),
      };

      return {
        summary,
        creatives,
        campaigns: Array.from(campaignMap.values()),
        adsets: Array.from(adsetMap.values()),
      };
    },
    enabled: !!accountId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    // Prevent showing stale data from other accounts
    placeholderData: undefined,
    // Always refetch when component mounts (account may have changed)
    refetchOnMount: "always",
  });
}
