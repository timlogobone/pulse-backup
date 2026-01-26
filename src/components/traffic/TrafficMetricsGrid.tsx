import React from "react";
import { TrafficMetrics } from "@/hooks/useTrafficAnalysis";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface TrafficMetricsGridProps {
  metrics: TrafficMetrics | null;
  isLoading: boolean;
  comparisonLabel?: string;
}

interface MetricCardProps {
  title: string;
  value: number | null;
  delta?: number;
  deltaType?: "positive" | "negative" | "neutral";
  previousValue?: number | null;
  comparisonLabel?: string;
  format?: "number" | "percent" | "duration";
}

function formatValue(value: number | null, format: "number" | "percent" | "duration" = "number"): string {
  if (value === null || value === 0) return "—";
  
  switch (format) {
    case "percent":
      return `${value.toFixed(2)}%`;
    case "duration":
      const mins = Math.floor(value / 60);
      const secs = Math.floor(value % 60);
      return `${mins}m ${secs}s`;
    default:
      if (value >= 1000) {
        return `${(value / 1000).toFixed(2)}k`;
      }
      return new Intl.NumberFormat("pt-BR").format(Math.round(value));
  }
}

function MetricCard({
  title,
  value,
  delta,
  deltaType = "neutral",
  previousValue,
  comparisonLabel,
  format = "number",
}: MetricCardProps) {
  const DeltaIcon = deltaType === "positive" ? TrendingUp : deltaType === "negative" ? TrendingDown : Minus;
  const hasData = value !== null && value !== 0;

  return (
    <Card className="bg-card/50 border-border/50 hover:bg-card/80 transition-colors">
      <CardContent className="p-3">
        <p className="text-xs text-muted-foreground truncate mb-1">{title}</p>
        <p className="text-lg font-semibold tabular-nums truncate">
          {formatValue(value, format)}
        </p>
        {hasData && delta !== undefined && delta !== 0 && (
          <div className="flex items-center gap-1 mt-1 flex-wrap">
            <div
              className={cn(
                "flex items-center gap-0.5 text-xs font-medium shrink-0",
                deltaType === "positive" && "text-success",
                deltaType === "negative" && "text-destructive",
                deltaType === "neutral" && "text-muted-foreground"
              )}
            >
              <DeltaIcon className="h-3 w-3" />
              <span>{delta > 0 ? "+" : ""}{delta.toFixed(2)}%</span>
            </div>
            {comparisonLabel && previousValue !== null && previousValue !== undefined && previousValue !== 0 && (
              <span className="text-[10px] text-muted-foreground truncate">
                {comparisonLabel} ({formatValue(previousValue, format)})
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function TrafficMetricsGrid({ metrics, isLoading, comparisonLabel = "VS MTD" }: TrafficMetricsGridProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {Array.from({ length: 18 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        Sem dados de tráfego disponíveis para o período selecionado.
      </div>
    );
  }

  interface RowItem {
    key: string;
    title: string;
    value: number;
    delta: number;
    deltaType: "positive" | "negative" | "neutral";
    previousValue: number;
    format?: "number" | "percent" | "duration";
  }

  const rows: RowItem[][] = [
    // Row 1 - GA4 Base Metrics
    [
      { key: "sessions", title: "Sessões", ...metrics.sessions },
      { key: "pageViews", title: "Pageviews", ...metrics.pageViews },
      { key: "users", title: "Usuários", ...metrics.users },
      { key: "newUsers", title: "Novos Usuários", ...metrics.newUsers },
      { key: "avgSessionDuration", title: "Tempo Médio/Sessão", ...metrics.avgSessionDuration, format: "duration" as const },
      { key: "bounceRate", title: "Bounce Rate", ...metrics.bounceRate, format: "percent" as const },
    ],
    // Row 2 - Sessions by Channel
    [
      { key: "sessionsTotal", title: "Sessões Geral", ...metrics.sessions },
      { key: "sessionsPaidMedia", title: "Sessões Mídia Paga", ...metrics.sessionsPaidMedia },
      { key: "sessionsOrganic", title: "Sessões Orgânicas", ...metrics.sessionsOrganic },
      { key: "sessionsFacebook", title: "Sessões Meta", ...metrics.sessionsFacebook },
      { key: "sessionsGoogle", title: "Sessões Google", ...metrics.sessionsGoogle },
      { key: "sessionsTiktok", title: "Sessões TikTok", ...metrics.sessionsTiktok },
    ],
    // Row 3 - E-commerce Funnel
    [
      { key: "sessionsWithView", title: "Sessões c/ Itens Visualizados", ...metrics.sessionsWithView },
      { key: "sessionsWithAddToCart", title: "Sessões c/ Add to Cart", ...metrics.sessionsWithAddToCart },
      { key: "sessionsWithCheckout", title: "Sessões c/ Begin Checkout", ...metrics.sessionsWithCheckout },
      { key: "conversionRate", title: "Taxa de Conversão (pagos)", ...metrics.conversionRate, format: "percent" as const },
      { key: "sessionsDirect", title: "Sessões Diretas", ...metrics.sessionsDirect },
      { key: "placeholder", title: "—", value: 0, delta: 0, deltaType: "neutral" as const, previousValue: 0 },
    ],
  ];

  return (
    <div className="space-y-3">
      {rows.map((row, rowIndex) => (
        <div key={rowIndex} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {row.map((item) => (
            <MetricCard
              key={item.key}
              title={item.title}
              value={item.value}
              delta={item.delta}
              deltaType={item.deltaType}
              previousValue={item.previousValue}
              comparisonLabel={comparisonLabel}
              format={item.format}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
