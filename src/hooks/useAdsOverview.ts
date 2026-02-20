import { useMemo } from "react";
import { useMetaAdsAnalysis } from "./useMetaAdsAnalysis";
import { useGoogleAdsAnalysis } from "./useGoogleAdsAnalysis";

export interface UnifiedDailyPoint {
  date: string;
  spendMeta: number;
  spendGoogle: number;
  spendTotal: number;
  revenueMeta: number;
  roasBlended: number;
}

export function useAdsOverview(
  startDate: Date,
  endDate: Date,
  compStartDate: Date | null,
  compEndDate: Date | null,
  normalizeDays?: number
) {
  const { data: metaData, isLoading: metaLoading } = useMetaAdsAnalysis(startDate, endDate, compStartDate, compEndDate, normalizeDays);
  const { data: googleData, isLoading: googleLoading } = useGoogleAdsAnalysis(startDate, endDate, compStartDate, compEndDate, normalizeDays);

  const overview = useMemo(() => {
    if (!metaData && !googleData) return null;

    const metaSpend = metaData?.currentKpis.spend || 0;
    const googleSpend = googleData?.currentKpis.spend || 0;
    const totalSpend = metaSpend + googleSpend;

    const metaRevenue = metaData?.currentKpis.revenue || 0;
    const googleConversions = googleData?.currentKpis.conversions || 0;

    const metaPct = totalSpend > 0 ? (metaSpend / totalSpend) * 100 : 0;
    const googlePct = totalSpend > 0 ? (googleSpend / totalSpend) * 100 : 0;

    const metaRoas = metaData?.currentKpis.roas || 0;
    const googleCpa = googleData?.currentKpis.cpa || 0;

    // Blended metrics
    const metaConversions = metaData?.currentKpis.purchases || 0;
    const totalConversions = metaConversions + googleConversions;
    const blendedCpa = totalConversions > 0 ? totalSpend / totalConversions : 0;
    const blendedRoas = totalSpend > 0 ? metaRevenue / totalSpend : 0; // Only Meta has revenue

    // Google extra
    const googleClicks = googleData?.currentKpis.clicks || 0;
    const googleImpressions = googleData?.currentKpis.impressions || 0;
    const googleCtr = googleData?.currentKpis.ctr || 0;

    return {
      totalSpend,
      metaSpend,
      googleSpend,
      metaPct,
      googlePct,
      metaRevenue,
      metaRoas,
      googleConversions,
      googleCpa,
      blendedCpa,
      blendedRoas,
      totalConversions,
      metaConversions,
      googleClicks,
      googleImpressions,
      googleCtr,
    };
  }, [metaData, googleData]);

  // Build unified daily series
  const unifiedDailySeries = useMemo<UnifiedDailyPoint[]>(() => {
    const metaSeries = metaData?.dailySeries || [];
    const googleSeries = googleData?.dailySeries || [];
    const dateMap = new Map<string, UnifiedDailyPoint>();

    for (const m of metaSeries) {
      dateMap.set(m.date, {
        date: m.date,
        spendMeta: m.spend,
        spendGoogle: 0,
        spendTotal: m.spend,
        revenueMeta: m.revenue,
        roasBlended: 0,
      });
    }
    for (const g of googleSeries) {
      const existing = dateMap.get(g.date);
      if (existing) {
        existing.spendGoogle = g.spend;
        existing.spendTotal = existing.spendMeta + g.spend;
      } else {
        dateMap.set(g.date, {
          date: g.date,
          spendMeta: 0,
          spendGoogle: g.spend,
          spendTotal: g.spend,
          revenueMeta: 0,
          roasBlended: 0,
        });
      }
    }

    const sorted = [...dateMap.values()].sort((a, b) => a.date.localeCompare(b.date));
    for (const d of sorted) {
      d.roasBlended = d.spendTotal > 0 ? d.revenueMeta / d.spendTotal : 0;
    }
    return sorted;
  }, [metaData, googleData]);

  return { data: overview, isLoading: metaLoading || googleLoading, metaData, googleData, unifiedDailySeries };
}
