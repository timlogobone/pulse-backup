import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { BarChart3, TrendingUp } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import type { MtdSummary } from "@/hooks/useDailySummary";

const fmtC = (v: number, d = 0) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const fmtN = (v: number) => new Intl.NumberFormat("pt-BR").format(Math.round(v));

interface Props {
  mtd: MtdSummary;
  daysElapsed: number;
  daysInMonth: number;
}

export function MtdBlock({ mtd, daysElapsed, daysInMonth }: Props) {
  const pctElapsed = (daysElapsed / daysInMonth) * 100;
  const hasTarget = mtd.targetRevenue > 0;

  const metrics = [
    { label: "Receita MTD", value: fmtC(mtd.revenue), pct: mtd.pctRevenue, target: mtd.targetRevenue > 0 ? fmtC(mtd.targetRevenue) : null },
    { label: "Investimento MTD", value: fmtC(mtd.spend), pct: mtd.pctSpend, target: mtd.targetSpend > 0 ? fmtC(mtd.targetSpend) : null },
    { label: "Pedidos MTD", value: fmtN(mtd.orders), pct: mtd.targetOrders > 0 ? (mtd.orders / mtd.targetOrders) * 100 : 0, target: mtd.targetOrders > 0 ? fmtN(mtd.targetOrders) : null },
    { label: "Sessões MTD", value: fmtN(mtd.sessions), pct: mtd.targetSessions > 0 ? (mtd.sessions / mtd.targetSessions) * 100 : 0, target: mtd.targetSessions > 0 ? fmtN(mtd.targetSessions) : null },
  ];

  // Pacing
  const expectedPct = pctElapsed;
  const pacingOk = mtd.pctRevenue >= expectedPct * 0.85;

  // Projection
  const projected = mtd.projectedRevenue;
  const projectedOpt = mtd.projectedRevenueOptimistic;
  const target = mtd.targetRevenue;
  const gap = target > 0 ? projected - target : 0;
  const gapPct = target > 0 ? (gap / target) * 100 : 0;
  const onTrack = gap >= 0;

  // Sensitivity
  const dailyNeeded = target > 0 && daysInMonth > daysElapsed
    ? (target - mtd.revenue) / (daysInMonth - daysElapsed)
    : 0;

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-chart-1" />
            Mês (MTD) + Metas + Projeção
          </CardTitle>
          <span className="text-xs text-muted-foreground">
            Dia {daysElapsed} de {daysInMonth} ({pctElapsed.toFixed(0)}%)
          </span>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-0 space-y-5">
        {/* MTD KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {metrics.map((m) => (
            <div key={m.label} className="space-y-2">
              <p className="text-xs text-muted-foreground">{m.label}</p>
              <p className="text-lg font-semibold tabular-nums">{m.value}</p>
              {m.target && (
                <>
                  <Progress value={Math.min(m.pct, 100)} className="h-1.5" />
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] text-muted-foreground">
                      {m.pct.toFixed(0)}% da meta ({m.target})
                    </p>
                    {m.pct > 0 && (
                      <p className={cn(
                        "text-[10px] font-medium",
                        m.pct >= expectedPct * 0.85 ? "text-emerald-500" : "text-red-500"
                      )}>
                        {m.pct >= expectedPct ? "✓" : "⚠"} Pacing
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>

        {/* Projection */}
        {hasTarget && (
          <div className="border-t border-border/30 pt-4">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="h-4 w-4 text-chart-3" />
              <span className="text-sm font-semibold">Projeção de Fechamento</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Run-rate (mês)</p>
                <p className="text-xl font-bold tabular-nums">{fmtC(projected)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Base últimos 7 dias</p>
                <p className="text-xl font-bold tabular-nums">{fmtC(projectedOpt)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Gap vs Meta</p>
                <p className={cn("text-xl font-bold tabular-nums", onTrack ? "text-emerald-500" : "text-red-500")}>
                  {onTrack ? "+" : ""}{fmtC(gap)} ({gapPct > 0 ? "+" : ""}{gapPct.toFixed(1)}%)
                </p>
              </div>
            </div>
            {dailyNeeded > 0 && (
              <p className="text-xs text-muted-foreground mt-2 italic">
                Para bater a meta, precisa de {fmtC(dailyNeeded)}/dia nos próximos {daysInMonth - daysElapsed} dias.
              </p>
            )}
          </div>
        )}

        {!hasTarget && (
          <p className="text-xs text-muted-foreground italic">
            Configure metas em Planejamento para ver o pacing e projeção.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
