import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { OverviewMetricCard } from "@/components/overview/OverviewMetricCard";
import { useApp } from "@/contexts/AppContext";
import { useAdsOverview } from "@/hooks/useAdsOverview";
import { useAdsDateFilters, CognitiveAICardAds } from "@/components/ads";
import { useAdsCognitive } from "@/hooks/useAdsCognitive";
import { Skeleton } from "@/components/ui/skeleton";
import {
  UnifiedHealthScore,
  UnifiedAlertBanner,
  UnifiedSpendStackChart,
  UnifiedEfficiencyTable,
  UnifiedAllocationEngine,
} from "@/components/ads";

// Reuse health score computation
function computeMetaScore(data: any): number {
  if (!data) return 50;
  const c = data.currentKpis;
  let score = 50;
  score += Math.min(c.roas / 2.0, 1.5) * 20 - 10;
  if (c.frequency <= 2) score += 10; else if (c.frequency <= 3) score += 3; else if (c.frequency <= 4) score -= 5; else score -= 12;
  if (c.ctrLink >= 1.5) score += 10; else if (c.ctrLink >= 1.0) score += 5; else if (c.ctrLink >= 0.5) score -= 3; else score -= 10;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function computeGoogleScore(data: any): number {
  if (!data) return 50;
  const c = data.currentKpis;
  let score = 50;
  if (c.conversions >= 20) score += 15; else if (c.conversions >= 5) score += 5; else if (c.conversions === 0 && c.spend > 50) score -= 15;
  if (c.ctr >= 3) score += 10; else if (c.ctr >= 1.5) score += 5; else if (c.ctr < 0.5 && c.impressions > 100) score -= 8;
  return Math.max(0, Math.min(100, Math.round(score)));
}

export default function AdsOverviewPage() {
  const { currentAccount } = useApp();
  const { startDate, endDate, comparisonPeriod, periodLabel, FilterUI } = useAdsDateFilters();

  const { data: overview, isLoading, metaData, googleData, unifiedDailySeries } = useAdsOverview(
    startDate, endDate,
    comparisonPeriod?.start ?? null, comparisonPeriod?.end ?? null,
    comparisonPeriod?.normalize ? comparisonPeriod.selectedDays : undefined
  );

  const cognitive = useAdsCognitive();

  const handleGenerate = () => {
    if (!overview || !currentAccount) return;
    cognitive.generate({
      account_name: currentAccount.name,
      currency: (currentAccount as any).currency || "BRL",
      period_label: periodLabel,
      comparison_label: comparisonPeriod?.label || "Sem comparativo",
      meta: metaData?.currentKpis,
      meta_comparison: metaData?.compKpis,
      google: googleData?.currentKpis,
      google_comparison: googleData?.compKpis,
      unified: overview,
    });
  };

  const metaScore = computeMetaScore(metaData);
  const googleScore = computeGoogleScore(googleData);

  return (
    <AppLayout>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <PageHeader title="Visão Unificada — Ads" description={currentAccount?.name || ""} />
        <FilterUI />
      </div>

      {isLoading && <Skeleton className="h-48" />}

      {overview && (
        <div className="space-y-6">
          <UnifiedHealthScore metaScore={metaScore} googleScore={googleScore} metaSpend={overview.metaSpend} googleSpend={overview.googleSpend} />

          <UnifiedAlertBanner
            metaRoas={overview.metaRoas}
            googleCpa={overview.googleCpa}
            metaSpend={overview.metaSpend}
            googleSpend={overview.googleSpend}
            metaPct={overview.metaPct}
            googlePct={overview.googlePct}
            googleConversions={overview.googleConversions}
            metaConversions={overview.metaConversions}
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <OverviewMetricCard title="Investimento Total" value={overview.totalSpend} format="currency" />
            <OverviewMetricCard title="Conversões Totais" value={overview.totalConversions} format="number" />
            <OverviewMetricCard title="CPA Blended" value={overview.blendedCpa} format="currency" />
            <OverviewMetricCard title="ROAS Meta" value={overview.metaRoas} format="decimal" />
          </div>

          <UnifiedSpendStackChart data={unifiedDailySeries} />

          <UnifiedEfficiencyTable
            metaSpend={overview.metaSpend}
            googleSpend={overview.googleSpend}
            metaConversions={overview.metaConversions}
            googleConversions={overview.googleConversions}
            metaCpa={overview.metaConversions > 0 ? overview.metaSpend / overview.metaConversions : 0}
            googleCpa={overview.googleCpa}
            metaCtr={metaData?.currentKpis.ctr || 0}
            googleCtr={overview.googleCtr}
            metaRoas={overview.metaRoas}
          />

          <UnifiedAllocationEngine
            metaSpend={overview.metaSpend}
            googleSpend={overview.googleSpend}
            metaCpa={overview.metaConversions > 0 ? overview.metaSpend / overview.metaConversions : 0}
            googleCpa={overview.googleCpa}
            metaRoas={overview.metaRoas}
          />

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
