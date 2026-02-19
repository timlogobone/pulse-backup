import { useMemo } from "react";
import { useMetaAdsAnalysis } from "./useMetaAdsAnalysis";
import { useGoogleAdsAnalysis } from "./useGoogleAdsAnalysis";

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
    };
  }, [metaData, googleData]);

  return { data: overview, isLoading: metaLoading || googleLoading, metaData, googleData };
}
