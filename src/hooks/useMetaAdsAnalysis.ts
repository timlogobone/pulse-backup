import { useQuery } from "@tanstack/react-query";
import { useApp } from "@/contexts/AppContext";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { format, differenceInDays, startOfWeek, subWeeks, endOfWeek, isWithinInterval } from "date-fns";
import { ptBR } from "date-fns/locale";

export interface MetaAdsKpis {
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  linkClicks: number;
  purchases: number;
  revenue: number;
  videoPlays3s: number;
  landingPageViews: number;
  frequency: number;
  cpm: number;
  ctr: number;
  ctrLink: number;
  thumbStopRatio: number;
  hookConnectRate: number;
  roas: number;
  cpa: number;
  cps?: number;
}

export interface MetaAdCreative {
  adId: string;
  adName: string;
  campaignName: string;
  adsetName: string;
  thumbnailUrl: string | null;
  spend: number;
  revenue: number;
  roas: number;
  ctrLink: number;
  cpm: number;
  thumbStopRatio: number;
  hookConnectRate: number;
  cpa: number;
  frequency: number;
  impressions: number;
  linkClicks: number;
  purchases: number;
  videoPlays3s: number;
  landingPageViews: number;
}

export interface MetaAdsWeekly {
  label: string;
  dateRange: string;
  startDate: string;
  endDate: string;
  kpis: MetaAdsKpis;
}

export interface MetaAdsDailyPoint {
  date: string;
  cpm: number;
  ctrLink: number;
  thumbStopRatio: number;
  hookConnectRate: number;
  frequency: number;
  spend: number;
  revenue: number;
}

function calcKpis(rows: any[]): MetaAdsKpis {
  const spend = rows.reduce((s, r) => s + (r.spend || 0), 0);
  const impressions = rows.reduce((s, r) => s + (r.impressions || 0), 0);
  const reach = rows.reduce((s, r) => s + (r.reach || 0), 0);
  const clicks = rows.reduce((s, r) => s + (r.clicks || 0), 0);
  const linkClicks = rows.reduce((s, r) => s + (r.link_clicks || 0), 0);
  const purchases = rows.reduce((s, r) => s + (r.purchases || 0), 0);
  const revenue = rows.reduce((s, r) => s + (r.revenue || 0), 0);
  const videoPlays3s = rows.reduce((s, r) => s + (r.video_plays_3s || 0), 0);
  const landingPageViews = rows.reduce((s, r) => s + (r.landing_page_views || 0), 0);

  const frequency = reach > 0 ? impressions / reach : 0;
  const cpm = impressions > 0 ? (spend / impressions) * 1000 : 0;
  const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
  const ctrLink = impressions > 0 ? (linkClicks / impressions) * 100 : 0;
  const thumbStopRatio = impressions > 0 ? (videoPlays3s / impressions) * 100 : 0;
  const hookConnectRate = linkClicks > 0 ? (landingPageViews / linkClicks) * 100 : 0;
  const roas = spend > 0 ? revenue / spend : 0;
  const cpa = purchases > 0 ? spend / purchases : 0;

  return { spend, impressions, reach, clicks, linkClicks, purchases, revenue, videoPlays3s, landingPageViews, frequency, cpm, ctr, ctrLink, thumbStopRatio, hookConnectRate, roas, cpa };
}

export function useMetaAdsAnalysis(
  startDate: Date,
  endDate: Date,
  compStartDate: Date | null,
  compEndDate: Date | null,
  normalizeDays?: number
) {
  const { currentAccount } = useApp();
  const startStr = format(startDate, "yyyy-MM-dd");
  const endStr = format(endDate, "yyyy-MM-dd");
  const compStartStr = compStartDate ? format(compStartDate, "yyyy-MM-dd") : null;
  const compEndStr = compEndDate ? format(compEndDate, "yyyy-MM-dd") : null;

  return useQuery({
    queryKey: ["meta-ads-analysis", currentAccount?.id, startStr, endStr, compStartStr, compEndStr, normalizeDays],
    queryFn: async () => {
      if (!currentAccount?.id) return null;

      const rows = await fetchAllRows<any>(
        "meta_ad_insights",
        "date, ad_id, ad_name, campaign_name, adset_name, thumbnail_url, spend, impressions, reach, clicks, link_clicks, purchases, revenue, video_plays_3s, landing_page_views",
        (q: any) => q.eq("account_id", currentAccount.id).gte("date", startStr).lte("date", endStr)
      );

      // Fetch sessions from kpi_daily for CPS calculation
      const sessionRows = await fetchAllRows<any>(
        "kpi_daily",
        "sessions_facebook",
        (q: any) => q.eq("account_id", currentAccount.id).gte("date", startStr).lte("date", endStr)
      );
      const totalSessions = sessionRows.reduce((s: number, r: any) => s + (r.sessions_facebook || 0), 0);

      let compRows: any[] = [];
      let compSessions = 0;
      if (compStartStr && compEndStr) {
        compRows = await fetchAllRows<any>(
          "meta_ad_insights",
          "spend, impressions, reach, clicks, link_clicks, purchases, revenue, video_plays_3s, landing_page_views",
          (q: any) => q.eq("account_id", currentAccount.id).gte("date", compStartStr).lte("date", compEndStr)
        );
        const compSessionRows = await fetchAllRows<any>(
          "kpi_daily",
          "sessions_facebook",
          (q: any) => q.eq("account_id", currentAccount.id).gte("date", compStartStr).lte("date", compEndStr)
        );
        compSessions = compSessionRows.reduce((s: number, r: any) => s + (r.sessions_facebook || 0), 0);
      }

      // KPIs
      const currentKpis = calcKpis(rows);
      currentKpis.cps = totalSessions > 0 ? currentKpis.spend / totalSessions : 0;
      const compKpis = compRows.length > 0 ? calcKpis(compRows) : null;
      if (compKpis) {
        compKpis.cps = compSessions > 0 ? compKpis.spend / compSessions : 0;
      }

      // Normalize comparison if needed
      let normalizedCompKpis = compKpis;
      if (compKpis && normalizeDays) {
        const compDays = differenceInDays(compEndDate!, compStartDate!) + 1;
        if (compDays > 0) {
          const factor = normalizeDays / compDays;
          normalizedCompKpis = {
            ...compKpis,
            spend: compKpis.spend * factor,
            impressions: compKpis.impressions * factor,
            reach: compKpis.reach * factor,
            clicks: compKpis.clicks * factor,
            linkClicks: compKpis.linkClicks * factor,
            purchases: compKpis.purchases * factor,
            revenue: compKpis.revenue * factor,
            videoPlays3s: compKpis.videoPlays3s * factor,
            landingPageViews: compKpis.landingPageViews * factor,
            // Rates stay the same
          };
        }
      }

      // Daily time series
      const dailyMap = new Map<string, any[]>();
      rows.forEach(r => {
        const arr = dailyMap.get(r.date) || [];
        arr.push(r);
        dailyMap.set(r.date, arr);
      });
      const dailySeries: MetaAdsDailyPoint[] = Array.from(dailyMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, dayRows]) => {
          const k = calcKpis(dayRows);
          return { date, cpm: k.cpm, ctrLink: k.ctrLink, thumbStopRatio: k.thumbStopRatio, hookConnectRate: k.hookConnectRate, frequency: k.frequency, spend: k.spend, revenue: k.revenue };
        });

      // Creatives aggregated
      const creativeMap = new Map<string, any[]>();
      rows.forEach(r => {
        const arr = creativeMap.get(r.ad_id) || [];
        arr.push(r);
        creativeMap.set(r.ad_id, arr);
      });
      const creatives: MetaAdCreative[] = Array.from(creativeMap.entries()).map(([adId, adRows]) => {
        const k = calcKpis(adRows);
        const first = adRows[0];
        return {
          adId,
          adName: first.ad_name || adId,
          campaignName: first.campaign_name || "",
          adsetName: first.adset_name || "",
          thumbnailUrl: first.thumbnail_url,
          ...k,
        };
      }).sort((a, b) => b.spend - a.spend);

      // Weekly — last 4 real weeks (Mon-Sun), current week on top
      const today = new Date();
      const currentWeekStart = startOfWeek(today, { weekStartsOn: 1 });
      const weekLabels = ["Semana Atual", "Semana passada", "2 semanas atrás", "3 semanas atrás"];
      const weeks: MetaAdsWeekly[] = weekLabels.map((label, i) => {
        const wStart = i === 0 ? currentWeekStart : subWeeks(currentWeekStart, i);
        const wEnd = i === 0 ? today : endOfWeek(wStart, { weekStartsOn: 1 });
        const wStartStr = format(wStart, "yyyy-MM-dd");
        const wEndStr = format(wEnd, "yyyy-MM-dd");
        const weekRows = rows.filter(r => r.date >= wStartStr && r.date <= wEndStr);
        return {
          label,
          dateRange: `${format(wStart, "dd/MM")} - ${format(wEnd, "dd/MM")}`,
          startDate: wStartStr,
          endDate: wEndStr,
          kpis: calcKpis(weekRows),
        };
      });

      return { currentKpis, compKpis: normalizedCompKpis, dailySeries, creatives, weeks };
    },
    enabled: !!currentAccount?.id,
    staleTime: 1000 * 60 * 5,
  });
}
