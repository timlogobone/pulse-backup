import React, { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/contexts/AppContext";
import { useMetaAdsAnalysis } from "@/hooks/useMetaAdsAnalysis";
import { useGoogleAdsAnalysis } from "@/hooks/useGoogleAdsAnalysis";
import { useAdsOverview } from "@/hooks/useAdsOverview";
import { useAdsCognitive } from "@/hooks/useAdsCognitive";
import { OverviewMetricCard } from "@/components/overview/OverviewMetricCard";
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
  GoogleAdsHealthScore,
  GoogleAdsAlertBanner,
  GoogleAdsKpiCards,
  GoogleAdsTrendChart,
  GoogleAdsSpendCpaScatter,
  GoogleAdsWeeklyHeatmap,
  GoogleAdsWeeklyAccordion,
  UnifiedHealthScore,
  UnifiedAlertBanner,
  UnifiedSpendStackChart,
  UnifiedEfficiencyTable,
  UnifiedAllocationEngine,
  UnifiedWeeklyAccordion,
} from "@/components/ads";

function MetaAdsTab({ startDate, endDate, comparisonPeriod, periodLabel }: any) {
  const { currentAccount } = useApp();
  const { data, isLoading } = useMetaAdsAnalysis(
    startDate, endDate,
    comparisonPeriod?.start ?? null, comparisonPeriod?.end ?? null,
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
        name: c.adName, campaign: c.campaignName, spend: c.spend,
        revenue: c.revenue, roas: c.roas, ctrLink: c.ctrLink,
        cpm: c.cpm, cpa: c.cpa, frequency: c.frequency,
      })),
      weekly: data.weeks.map(w => ({ label: w.label, ...w.kpis })),
    });
  };

  if (isLoading) return <div className="space-y-4"><div className="grid grid-cols-5 gap-3">{Array.from({ length: 15 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div><Skeleton className="h-64" /></div>;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <AdsHealthScore current={data.currentKpis} comparison={data.compKpis} creatives={data.creatives} dailySeries={data.dailySeries} />
      <AdsAlertBanner current={data.currentKpis} comparison={data.compKpis} creatives={data.creatives} dailySeries={data.dailySeries} />
      <AdsFunnelChart current={data.currentKpis} />
      <AdsKpiCards current={data.currentKpis} comparison={data.compKpis} comparisonLabel={comparisonPeriod?.label ?? null} />
      <AdsTimeSeriesCharts data={data.dailySeries} />
      <AdsWeeklyHeatmap weeks={data.weeks} />
      <AdsSpendRoasScatter data={data.dailySeries} />
      <TopCreativesTable creatives={data.creatives} />
      <AdsWeeklyAccordion weeks={data.weeks} />
      <AdsDecisionTree current={data.currentKpis} comparison={data.compKpis} />
      <CognitiveAICardAds data={cognitive.data} isLoading={cognitive.isLoading} error={cognitive.error} onGenerate={handleGenerateInsights} accountName={currentAccount?.name || ""} periodLabel={periodLabel} comparisonLabel={comparisonPeriod?.label ?? null} />
    </div>
  );
}

function GoogleAdsTab({ startDate, endDate, comparisonPeriod, periodLabel }: any) {
  const { currentAccount } = useApp();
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

  if (isLoading) return <Skeleton className="h-48" />;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <GoogleAdsHealthScore current={data.currentKpis} comparison={data.compKpis} dailySeries={data.dailySeries} />
      <GoogleAdsAlertBanner current={data.currentKpis} comparison={data.compKpis} dailySeries={data.dailySeries} />
      <GoogleAdsKpiCards current={data.currentKpis} comparison={data.compKpis} comparisonLabel={comparisonPeriod?.label ?? null} />
      <GoogleAdsTrendChart data={data.dailySeries} />
          <GoogleAdsWeeklyHeatmap weeks={data.weeks} />
          <GoogleAdsWeeklyAccordion weeks={data.weeks} />
          <GoogleAdsSpendCpaScatter data={data.dailySeries} />
      <CognitiveAICardAds data={cognitive.data} isLoading={cognitive.isLoading} error={cognitive.error} onGenerate={handleGenerate} accountName={currentAccount?.name || ""} periodLabel={periodLabel} comparisonLabel={comparisonPeriod?.label ?? null} />
    </div>
  );
}

function computeMetaHealthScore(data: any): number {
  if (!data) return 50;
  const { currentKpis: c, compKpis: comp, creatives, dailySeries } = data;
  let score = 50;
  const roasScore = Math.min(c.roas / 2.0, 1.5) * 20;
  score += roasScore - 10;
  if (dailySeries.length >= 7) {
    const last7 = dailySeries.slice(-7);
    const f3 = last7.slice(0, 3).reduce((s: number, d: any) => s + d.cpm, 0) / 3;
    const l3 = last7.slice(-3).reduce((s: number, d: any) => s + d.cpm, 0) / 3;
    if (f3 > 0) { const ch = ((l3 - f3) / f3) * 100; if (ch > 20) score -= 15; else if (ch > 10) score -= 8; else if (ch < -10) score += 8; else score += 3; }
  }
  if (c.frequency <= 2) score += 10; else if (c.frequency <= 3) score += 3; else if (c.frequency <= 4) score -= 5; else score -= 12;
  if (c.ctrLink >= 1.5) score += 10; else if (c.ctrLink >= 1.0) score += 5; else if (c.ctrLink >= 0.5) score -= 3; else score -= 10;
  if (creatives.length > 0) {
    const pauseCount = creatives.filter((cr: any) => { if (cr.roas >= 3 && cr.ctrLink >= 1) return false; if (cr.roas >= 1.5) return false; if (cr.frequency > 3) return false; if (cr.roas >= 0.5 && cr.spend > 0) return false; return true; }).length;
    const pausePct = pauseCount / creatives.length;
    if (pausePct <= 0.1) score += 10; else if (pausePct <= 0.3) score += 3; else if (pausePct <= 0.5) score -= 5; else score -= 12;
  }
  return Math.max(0, Math.min(100, Math.round(score)));
}

function computeGoogleHealthScore(data: any): number {
  if (!data) return 50;
  const { currentKpis: c, compKpis: comp, dailySeries } = data;
  let score = 50;
  if (comp && comp.cpa > 0) { const ch = ((c.cpa - comp.cpa) / comp.cpa) * 100; if (ch < -20) score += 20; else if (ch < -5) score += 10; else if (ch > 20) score -= 20; else if (ch > 5) score -= 10; } else if (c.conversions > 0) score += 5;
  if (c.conversions >= 20) score += 15; else if (c.conversions >= 5) score += 5; else if (c.conversions === 0 && c.spend > 50) score -= 15;
  if (c.ctr >= 3) score += 10; else if (c.ctr >= 1.5) score += 5; else if (c.ctr < 0.5 && c.impressions > 100) score -= 8;
  if (dailySeries.length > 0) { const wr = dailySeries.filter((d: any) => d.spend > 0 && d.conversions === 0).length / dailySeries.length; if (wr <= 0.1) score += 8; else if (wr <= 0.3) score += 2; else if (wr >= 0.6) score -= 12; else score -= 5; }
  return Math.max(0, Math.min(100, Math.round(score)));
}

function UnifiedTab({ startDate, endDate, comparisonPeriod, periodLabel }: any) {
  const { currentAccount } = useApp();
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

  if (isLoading) return <Skeleton className="h-48" />;
  if (!overview) return null;

  const metaScore = computeMetaHealthScore(metaData);
  const googleScore = computeGoogleHealthScore(googleData);
  const metaCpa = overview.metaConversions > 0 ? overview.metaSpend / overview.metaConversions : 0;
  const metaCtr = metaData?.currentKpis.ctr || 0;

  return (
    <div className="space-y-6">
      {/* Unified Health Score */}
      <UnifiedHealthScore metaScore={metaScore} googleScore={googleScore} metaSpend={overview.metaSpend} googleSpend={overview.googleSpend} />

      {/* Cross-channel alerts */}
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

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <OverviewMetricCard title="Investimento Total" value={overview.totalSpend} format="currency" />
        <OverviewMetricCard title="Conversões Totais" value={overview.totalConversions} format="number" />
        <OverviewMetricCard title="CPA Blended" value={overview.blendedCpa} format="currency" tooltip="Investimento total ÷ Conversões totais (Meta + Google)." />
        <OverviewMetricCard title="ROAS Meta" value={overview.metaRoas} format="decimal" tooltip="Receita Meta ÷ Investimento Total. Apenas Meta tem dado de receita." />
      </div>

      {/* Spend Stack Chart */}
      <UnifiedSpendStackChart data={unifiedDailySeries} />

      {/* Efficiency Table */}
      <UnifiedEfficiencyTable
        metaSpend={overview.metaSpend}
        googleSpend={overview.googleSpend}
        metaConversions={overview.metaConversions}
        googleConversions={overview.googleConversions}
        metaCpa={metaCpa}
        googleCpa={overview.googleCpa}
        metaCtr={metaCtr}
        googleCtr={overview.googleCtr}
        metaRoas={overview.metaRoas}
      />

      {/* Allocation Engine */}
      <UnifiedAllocationEngine
        metaSpend={overview.metaSpend}
        googleSpend={overview.googleSpend}
        metaCpa={metaCpa}
        googleCpa={overview.googleCpa}
        metaRoas={overview.metaRoas}
      />

      {/* Unified Weekly Accordion */}
      <UnifiedWeeklyAccordion metaWeeks={metaData?.weeks || []} googleWeeks={googleData?.weeks || []} />

      {/* Cognitive AI */}
      <CognitiveAICardAds data={cognitive.data} isLoading={cognitive.isLoading} error={cognitive.error} onGenerate={handleGenerate} accountName={currentAccount?.name || ""} periodLabel={periodLabel} comparisonLabel={comparisonPeriod?.label ?? null} />
    </div>
  );
}

export default function AdsPage() {
  const { currentAccount } = useApp();
  const { startDate, endDate, comparisonPeriod, periodLabel, FilterUI } = useAdsDateFilters();

  return (
    <AppLayout>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <PageHeader title="Ads" description={currentAccount?.name || ""} />
        <FilterUI />
      </div>

      <Tabs defaultValue="meta" className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="meta">Meta Ads</TabsTrigger>
          <TabsTrigger value="google">Google Ads</TabsTrigger>
          <TabsTrigger value="unified">Visão Unificada</TabsTrigger>
        </TabsList>

        <TabsContent value="meta">
          <MetaAdsTab startDate={startDate} endDate={endDate} comparisonPeriod={comparisonPeriod} periodLabel={periodLabel} />
        </TabsContent>
        <TabsContent value="google">
          <GoogleAdsTab startDate={startDate} endDate={endDate} comparisonPeriod={comparisonPeriod} periodLabel={periodLabel} />
        </TabsContent>
        <TabsContent value="unified">
          <UnifiedTab startDate={startDate} endDate={endDate} comparisonPeriod={comparisonPeriod} periodLabel={periodLabel} />
        </TabsContent>
      </Tabs>
    </AppLayout>
  );
}
