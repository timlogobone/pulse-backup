import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OverviewMetricCard } from "@/components/overview/OverviewMetricCard";
import { useApp } from "@/contexts/AppContext";
import { useAdsOverview } from "@/hooks/useAdsOverview";
import { useAdsDateFilters, CognitiveAICardAds } from "@/components/ads";
import { useAdsCognitive } from "@/hooks/useAdsCognitive";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdsOverviewPage() {
  const { currentAccount } = useApp();
  const { startDate, endDate, comparisonPeriod, periodLabel, FilterUI } = useAdsDateFilters();

  const { data: overview, isLoading, metaData, googleData } = useAdsOverview(
    startDate,
    endDate,
    comparisonPeriod?.start ?? null,
    comparisonPeriod?.end ?? null,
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

  return (
    <AppLayout>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <PageHeader title="Visão Unificada — Ads" description={currentAccount?.name || ""} />
        <FilterUI />
      </div>

      {isLoading && <Skeleton className="h-48" />}

      {overview && (
        <div className="space-y-6">
          {/* Total + mix */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <OverviewMetricCard title="Investimento Total" value={overview.totalSpend} format="currency" />
            <OverviewMetricCard title="Meta Ads" value={overview.metaSpend} format="currency" suffix={` (${overview.metaPct.toFixed(0)}%)`} />
            <OverviewMetricCard title="Google Ads" value={overview.googleSpend} format="currency" suffix={` (${overview.googlePct.toFixed(0)}%)`} />
            <OverviewMetricCard title="ROAS Meta" value={overview.metaRoas} format="decimal" />
          </div>

          {/* Meta + Google side by side */}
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

          {/* IA Cognitiva */}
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
