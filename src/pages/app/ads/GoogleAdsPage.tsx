import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { OverviewMetricCard } from "@/components/overview/OverviewMetricCard";
import { AlertCircle } from "lucide-react";
import { useApp } from "@/contexts/AppContext";
import { useGoogleAdsAnalysis } from "@/hooks/useGoogleAdsAnalysis";
import { useAdsDateFilters } from "@/components/ads/AdsDateFilters";

export default function GoogleAdsPage() {
  const { currentAccount } = useApp();
  const { startDate, endDate, comparisonPeriod, periodLabel, FilterUI } = useAdsDateFilters();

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

  return (
    <AppLayout>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <PageHeader title="Google Ads" description={currentAccount?.name || ""} />
        <FilterUI />
      </div>

      {data && (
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
                  Dados detalhados por campanha, grupo de anúncios e termos de busca requerem integração direta com a API do Google Ads.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </AppLayout>
  );
}
