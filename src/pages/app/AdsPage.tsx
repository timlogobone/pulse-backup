import React, { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OverviewMetricCard } from "@/components/overview/OverviewMetricCard";
import { AlertCircle } from "lucide-react";
import { useApp } from "@/contexts/AppContext";
import { useMetaAdsAnalysis } from "@/hooks/useMetaAdsAnalysis";
import { useGoogleAdsAnalysis } from "@/hooks/useGoogleAdsAnalysis";
import { useAdsOverview } from "@/hooks/useAdsOverview";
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

function MetaAdsTab({ startDate, endDate, comparisonPeriod, periodLabel }: any) {
  const { currentAccount } = useApp();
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

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-5 gap-3">
          {Array.from({ length: 15 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      {/* Health Score + Alertas Automáticos */}
      <AdsHealthScore current={data.currentKpis} comparison={data.compKpis} creatives={data.creatives} dailySeries={data.dailySeries} />
      <AdsAlertBanner current={data.currentKpis} comparison={data.compKpis} creatives={data.creatives} dailySeries={data.dailySeries} />

      {/* Funil de Conversão */}
      <AdsFunnelChart current={data.currentKpis} />

      {/* KPIs */}
      <AdsKpiCards current={data.currentKpis} comparison={data.compKpis} comparisonLabel={comparisonPeriod?.label ?? null} />

      {/* Gráficos de Tendência */}
      <AdsTimeSeriesCharts data={data.dailySeries} />

      {/* Heatmap Semanal + Scatter */}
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
  );
}

function GoogleAdsTab({ startDate, endDate, comparisonPeriod }: any) {
  const { data, isLoading } = useGoogleAdsAnalysis(
    startDate,
    endDate,
    comparisonPeriod?.start ?? null,
    comparisonPeriod?.end ?? null,
    comparisonPeriod?.normalize ? comparisonPeriod.selectedDays : undefined
  );

  const delta = (cur: number, prev: number | undefined) => {
    if (!prev) return { delta: 0, deltaType: "neutral" as const };
    const d = ((cur - prev) / prev) * 100;
    return { delta: d, deltaType: d > 0 ? ("positive" as const) : d < 0 ? ("negative" as const) : ("neutral" as const) };
  };

  if (isLoading) return <Skeleton className="h-48" />;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <OverviewMetricCard
          title="Investimento Google"
          value={data.currentKpis.spend}
          format="currency"
          {...delta(data.currentKpis.spend, data.compKpis?.spend)}
          previousValue={data.compKpis?.spend}
          comparisonLabel={comparisonPeriod?.label ?? null}
        />
        <OverviewMetricCard
          title="Conversões"
          value={data.currentKpis.conversions}
          format="number"
          {...delta(data.currentKpis.conversions, data.compKpis?.conversions)}
          previousValue={data.compKpis?.conversions}
          comparisonLabel={comparisonPeriod?.label ?? null}
        />
        <OverviewMetricCard
          title="CPA"
          value={data.currentKpis.cpa}
          format="currency"
          {...(data.compKpis ? (() => {
            const d = delta(data.currentKpis.cpa, data.compKpis.cpa);
            return { ...d, deltaType: d.deltaType === "positive" ? "negative" as const : d.deltaType === "negative" ? "positive" as const : d.deltaType };
          })() : { delta: 0, deltaType: "neutral" as const })}
          previousValue={data.compKpis?.cpa}
          comparisonLabel={comparisonPeriod?.label ?? null}
        />
      </div>
      <Card className="bg-card/50 border-border/50">
        <CardContent className="flex items-center gap-3 py-8">
          <AlertCircle className="h-5 w-5 text-muted-foreground flex-shrink-0" />
          <div>
            <p className="text-sm font-medium">Dados limitados</p>
            <p className="text-xs text-muted-foreground">
              O Google Ads atualmente possui apenas dados agregados (investimento e conversões) do KPI diário.
              Dados detalhados por campanha requerem integração direta com a API do Google Ads.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function UnifiedTab({ startDate, endDate, comparisonPeriod, periodLabel }: any) {
  const { currentAccount } = useApp();
  const { data: overview, isLoading, metaData, googleData } = useAdsOverview(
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

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <OverviewMetricCard title="Investimento Total" value={overview.totalSpend} format="currency" />
        <OverviewMetricCard title="Meta Ads" value={overview.metaSpend} format="currency" suffix={` (${overview.metaPct.toFixed(0)}%)`} />
        <OverviewMetricCard title="Google Ads" value={overview.googleSpend} format="currency" suffix={` (${overview.googlePct.toFixed(0)}%)`} />
        <OverviewMetricCard title="ROAS Meta" value={overview.metaRoas} format="decimal" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Meta Ads</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 gap-2 text-xs">
            <div><span className="text-muted-foreground">Receita:</span> R$ {overview.metaRevenue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</div>
            <div><span className="text-muted-foreground">ROAS:</span> {overview.metaRoas.toFixed(2)}</div>
            <div><span className="text-muted-foreground">Invest:</span> R$ {overview.metaSpend.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</div>
            <div><span className="text-muted-foreground">Mix:</span> {overview.metaPct.toFixed(0)}%</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Google Ads</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 gap-2 text-xs">
            <div><span className="text-muted-foreground">Conversões:</span> {overview.googleConversions}</div>
            <div><span className="text-muted-foreground">CPA:</span> R$ {overview.googleCpa.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</div>
            <div><span className="text-muted-foreground">Invest:</span> R$ {overview.googleSpend.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</div>
            <div><span className="text-muted-foreground">Mix:</span> {overview.googlePct.toFixed(0)}%</div>
          </CardContent>
        </Card>
      </div>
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
          <GoogleAdsTab startDate={startDate} endDate={endDate} comparisonPeriod={comparisonPeriod} />
        </TabsContent>
        <TabsContent value="unified">
          <UnifiedTab startDate={startDate} endDate={endDate} comparisonPeriod={comparisonPeriod} periodLabel={periodLabel} />
        </TabsContent>
      </Tabs>
    </AppLayout>
  );
}
