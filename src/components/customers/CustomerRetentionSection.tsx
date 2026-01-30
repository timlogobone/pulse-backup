import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RetentionMetrics } from "@/hooks/useCustomerIntelligence";
import { ArrowRight, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface CustomerRetentionSectionProps {
  metrics: RetentionMetrics;
  isLoading?: boolean;
}

export function CustomerRetentionSection({ metrics, isLoading }: CustomerRetentionSectionProps) {
  const stages = [
    {
      label: "1ª → 2ª Compra",
      avgDays: metrics.avgTimeTo2nd,
      color: "bg-emerald-500",
    },
    {
      label: "2ª → 3ª Compra",
      avgDays: metrics.avgTimeTo3rd,
      color: "bg-blue-500",
    },
    {
      label: "3ª → 4ª Compra",
      avgDays: metrics.avgTimeTo4th,
      color: "bg-violet-500",
    },
  ];

  const distribution = [
    {
      label: "Até 30 dias",
      count: metrics.secondOrderIn30Days,
      pct: metrics.secondOrderIn30DaysPct,
      color: "bg-emerald-500",
    },
    {
      label: "Até 60 dias",
      count: metrics.secondOrderIn60Days,
      pct: metrics.secondOrderIn60DaysPct,
      color: "bg-blue-500",
    },
    {
      label: "Até 90 dias",
      count: metrics.secondOrderIn90Days,
      pct: metrics.secondOrderIn90DaysPct,
      color: "bg-violet-500",
    },
  ];

  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Retenção e Recompra</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-24 bg-muted rounded" />
            <div className="h-32 bg-muted rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  // Find where the biggest drop happens
  const dropAnalysis = (() => {
    const hasSecond = metrics.customersWithSecondOrder;
    const dropTo2nd = hasSecond > 0 ? 100 : 0;
    const dropTo3rd = metrics.avgTimeTo3rd ? 70 : 0; // Approximate
    
    if (metrics.secondOrderIn30DaysPct < 10) {
      return { stage: "1ª → 2ª compra", severity: "critical" };
    } else if (metrics.secondOrderIn30DaysPct < 20) {
      return { stage: "1ª → 2ª compra", severity: "warning" };
    }
    return null;
  })();

  return (
    <Card className="glass-card">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium flex items-center gap-2">
          <TrendingDown className="h-4 w-4 text-primary" />
          Retenção e Recompra
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Time Between Orders */}
        <div>
          <h4 className="text-sm font-medium text-foreground/70 mb-3">Tempo Médio Entre Compras</h4>
          <div className="flex items-center gap-2">
            {stages.map((stage, i) => (
              <React.Fragment key={stage.label}>
                <div className="flex-1">
                  <div className={cn("h-2 rounded-full", stage.color, stage.avgDays === null && "opacity-30")} />
                  <div className="mt-2 text-center">
                    <p className="text-xs text-foreground/60">{stage.label}</p>
                    <p className="text-lg font-semibold text-foreground">
                      {stage.avgDays !== null ? `${Math.round(stage.avgDays)}d` : "—"}
                    </p>
                  </div>
                </div>
                {i < stages.length - 1 && (
                  <ArrowRight className="h-4 w-4 text-foreground/30 flex-shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Distribution */}
        <div>
          <h4 className="text-sm font-medium text-foreground/70 mb-3">
            Distribuição: Tempo até 2ª Compra
          </h4>
          <div className="space-y-3">
            {distribution.map((item) => (
              <div key={item.label} className="flex items-center gap-3">
                <span className="text-xs text-foreground/60 w-20">{item.label}</span>
                <div className="flex-1 h-6 bg-muted rounded-full overflow-hidden">
                  <div
                    className={cn("h-full rounded-full transition-all", item.color)}
                    style={{ width: `${Math.min(item.pct, 100)}%` }}
                  />
                </div>
                <span className="text-sm font-medium text-foreground w-16 text-right">
                  {item.pct.toFixed(1)}%
                </span>
                <span className="text-xs text-foreground/50 w-16 text-right">
                  ({item.count})
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Drop Indicator */}
        {dropAnalysis && (
          <div className={cn(
            "p-3 rounded-lg border",
            dropAnalysis.severity === "critical" 
              ? "bg-red-500/10 border-red-500/30" 
              : "bg-amber-500/10 border-amber-500/30"
          )}>
            <p className="text-sm">
              <span className={cn(
                "font-medium",
                dropAnalysis.severity === "critical" ? "text-red-500" : "text-amber-500"
              )}>
                ⚠️ Gargalo identificado:
              </span>{" "}
              <span className="text-foreground/80">
                A base está "morrendo" na transição da{" "}
                <strong>{dropAnalysis.stage}</strong>. 
                {metrics.secondOrderIn30DaysPct < 10 
                  ? " Menos de 10% retornam em 30 dias."
                  : " Poucos clientes convertem rápido."}
              </span>
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
