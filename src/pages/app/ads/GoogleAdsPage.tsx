import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/contexts/AppContext";
import { useGoogleAdsAnalysis } from "@/hooks/useGoogleAdsAnalysis";
import { useAdsCognitive } from "@/hooks/useAdsCognitive";
import { useAdsDateFilters, CognitiveAICardAds, GoogleAdsWeeklyAccordion } from "@/components/ads";
import {
  GoogleAdsHealthScore,
  GoogleAdsAlertBanner,
  GoogleAdsKpiCards,
  GoogleAdsTrendChart,
  GoogleAdsSpendCpaScatter,
  GoogleAdsWeeklyHeatmap,
} from "@/components/ads";

export default function GoogleAdsPage() {
  const { currentAccount } = useApp();
  const { startDate, endDate, comparisonPeriod, periodLabel, FilterUI } = useAdsDateFilters();

  const { data, isLoading } = useGoogleAdsAnalysis(
    startDate, endDate,
    comparisonPeriod?.start ?? null, comparisonPeriod?.end ?? null,
    comparisonPeriod?.normalize ? comparisonPeriod.selectedDays : undefined
  );

  const cognitive = useAdsCognitive();

  const handleGenerate = () => {
    if (!data || !currentAccount) return;
    cognitive.generate({
      account_name: currentAccount.name,
      currency: (currentAccount as any).currency || "BRL",
      period_label: periodLabel,
      comparison_label: comparisonPeriod?.label || "Sem comparativo",
      google: data.currentKpis,
      google_comparison: data.compKpis,
    });
  };

  return (
    <AppLayout>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <PageHeader title="Google Ads" description={currentAccount?.name || ""} />
        <FilterUI />
      </div>

      {isLoading && <Skeleton className="h-48" />}

      {data && (
        <div className="space-y-6">
          <GoogleAdsHealthScore current={data.currentKpis} comparison={data.compKpis} dailySeries={data.dailySeries} />
          <GoogleAdsAlertBanner current={data.currentKpis} comparison={data.compKpis} dailySeries={data.dailySeries} />
          <GoogleAdsKpiCards current={data.currentKpis} comparison={data.compKpis} comparisonLabel={comparisonPeriod?.label ?? null} />
          <GoogleAdsTrendChart data={data.dailySeries} />
          <GoogleAdsWeeklyHeatmap weeks={data.weeks} />
          <GoogleAdsWeeklyAccordion weeks={data.weeks} />
          <GoogleAdsSpendCpaScatter data={data.dailySeries} />
          <CognitiveAICardAds
            data={cognitive.data}
            isLoading={cognitive.isLoading}
            error={cognitive.error}
            onGenerate={handleGenerate}
            accountName={currentAccount?.name || ""}
            periodLabel={periodLabel}
            comparisonLabel={comparisonPeriod?.label ?? null}
          />
        </div>
      )}
    </AppLayout>
  );
}
