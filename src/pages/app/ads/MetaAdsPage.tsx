import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/contexts/AppContext";
import { useMetaAdsAnalysis } from "@/hooks/useMetaAdsAnalysis";
import { useAdsCognitive } from "@/hooks/useAdsCognitive";
import {
  AdsKpiCards,
  AdsTimeSeriesCharts,
  TopCreativesTable,
  AdsWeeklyAccordion,
  AdsDecisionTree,
  CognitiveAICardAds,
  useAdsDateFilters,
  AdsHealthScore,
  AdsAlertBanner,
  AdsFunnelChart,
  AdsWeeklyHeatmap,
  AdsSpendRoasScatter,
} from "@/components/ads";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function MetaAdsPage() {
  const { currentAccount } = useApp();
  const { startDate, endDate, comparisonPeriod, periodLabel, FilterUI } = useAdsDateFilters();

  const { data, isLoading } = useMetaAdsAnalysis(
    startDate,
    endDate,
    comparisonPeriod?.start ?? null,
    comparisonPeriod?.end ?? null,
    comparisonPeriod?.normalize ? comparisonPeriod.selectedDays : undefined
  );

  const cognitive = useAdsCognitive();

  const handleGenerateInsights = () => {
    if (!data || !currentAccount) return;
    cognitive.generate({
      account_name: currentAccount.name,
      currency: (currentAccount as any).currency || "BRL",
      timezone: (currentAccount as any).timezone || "America/Sao_Paulo",
      period_label: periodLabel,
      comparison_label: comparisonPeriod?.label || "Sem comparativo",
      meta: data.currentKpis,
      meta_comparison: data.compKpis,
      creatives_top10: data.creatives.slice(0, 10).map(c => ({
        name: c.adName,
        campaign: c.campaignName,
        spend: c.spend,
        revenue: c.revenue,
        roas: c.roas,
        ctrLink: c.ctrLink,
        cpm: c.cpm,
        cpa: c.cpa,
        frequency: c.frequency,
      })),
      weekly: data.weeks.map(w => ({ label: w.label, ...w.kpis })),
    });
  };

  return (
    <AppLayout>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <PageHeader title="Meta Ads" description={currentAccount?.name || ""} />
        <FilterUI />
      </div>

      {isLoading && (
        <div className="space-y-4">
          <div className="grid grid-cols-5 gap-3">
            {Array.from({ length: 15 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
          </div>
          <Skeleton className="h-64" />
        </div>
      )}

      {data && (
        <div className="space-y-6">
          {/* Health Score + Alertas */}
          <AdsHealthScore current={data.currentKpis} comparison={data.compKpis} creatives={data.creatives} dailySeries={data.dailySeries} />
          <AdsAlertBanner current={data.currentKpis} comparison={data.compKpis} creatives={data.creatives} dailySeries={data.dailySeries} />

          {/* Funil */}
          <AdsFunnelChart current={data.currentKpis} />

          {/* KPIs */}
          <AdsKpiCards
            current={data.currentKpis}
            comparison={data.compKpis}
            comparisonLabel={comparisonPeriod?.label ?? null}
          />

          {/* Gráficos */}
          <AdsTimeSeriesCharts data={data.dailySeries} />

          {/* Heatmap + Scatter */}
          <AdsWeeklyHeatmap weeks={data.weeks} />
          <AdsSpendRoasScatter data={data.dailySeries} />

          {/* Criativos */}
          <TopCreativesTable creatives={data.creatives} />

          {/* Semana a Semana */}
          <AdsWeeklyAccordion weeks={data.weeks} />

          {/* Causas Prováveis */}
          <AdsDecisionTree current={data.currentKpis} comparison={data.compKpis} />

          {/* IA Cognitiva */}
          <CognitiveAICardAds
            data={cognitive.data}
            isLoading={cognitive.isLoading}
            error={cognitive.error}
            onGenerate={handleGenerateInsights}
            accountName={currentAccount?.name || ""}
            periodLabel={periodLabel}
            comparisonLabel={comparisonPeriod?.label ?? null}
          />
        </div>
      )}
    </AppLayout>
  );
}
