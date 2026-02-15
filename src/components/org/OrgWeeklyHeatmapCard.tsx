import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCurrency, formatNumber } from "@/lib/constants";
import type { WeeklyHeatCell } from "@/hooks/useOrgStrategicMetrics";

type HeatMetric = "revenue" | "orders" | "ticket";

interface OrgWeeklyHeatmapCardProps {
  heatmap: WeeklyHeatCell[];
}

export function OrgWeeklyHeatmapCard({ heatmap }: OrgWeeklyHeatmapCardProps) {
  const [metric, setMetric] = useState<HeatMetric>("revenue");

  if (heatmap.length === 0) return null;

  const accountMap = new Map<string, WeeklyHeatCell[]>();
  for (const cell of heatmap) {
    if (!accountMap.has(cell.accountId)) accountMap.set(cell.accountId, []);
    accountMap.get(cell.accountId)!.push(cell);
  }

  const weeks = Array.from(new Set(heatmap.map((c) => c.weekLabel))).sort();

  const getValue = (cell: WeeklyHeatCell | undefined): number => {
    if (!cell) return 0;
    switch (metric) {
      case "orders": return cell.orders;
      case "ticket": return cell.ticket;
      default: return cell.revenue;
    }
  };

  const maxValue = Math.max(...heatmap.map((c) => getValue(c)), 1);

  const getIntensityClass = (value: number): string => {
    const ratio = value / maxValue;
    if (ratio >= 0.8) return "bg-emerald-500/80 text-white";
    if (ratio >= 0.6) return "bg-emerald-500/50 text-foreground";
    if (ratio >= 0.4) return "bg-emerald-500/30 text-foreground";
    if (ratio >= 0.2) return "bg-emerald-500/15 text-foreground";
    if (ratio > 0) return "bg-muted text-muted-foreground";
    return "bg-muted/50 text-muted-foreground";
  };

  const formatVal = (v: number): string => {
    if (metric === "orders") return v > 0 ? v.toFixed(0) : "—";
    if (v >= 1000) return `${(v / 1000).toFixed(0)}k`;
    return v > 0 ? v.toFixed(0) : "—";
  };

  const formatTip = (v: number): string => {
    if (metric === "orders") return formatNumber(v);
    return formatCurrency(v);
  };

  const accounts = Array.from(accountMap.entries()).slice(0, 8);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            Heatmap Semanal
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger><Info className="h-3.5 w-3.5 text-muted-foreground" /></TooltipTrigger>
                <TooltipContent className="max-w-xs text-xs">
                  Mapa de calor por semana ISO. Verde mais intenso = maior valor relativo. Use o toggle para alternar entre métricas.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </CardTitle>
          <div className="flex gap-1">
            {(["revenue", "orders", "ticket"] as HeatMetric[]).map((m) => (
              <Badge
                key={m}
                variant={metric === m ? "default" : "outline"}
                className="cursor-pointer text-[10px] px-2 py-0.5"
                onClick={() => setMetric(m)}
              >
                {m === "revenue" ? "Receita" : m === "orders" ? "Pedidos" : "Ticket"}
              </Badge>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr>
                <th className="text-left font-medium text-muted-foreground pb-2 pr-3 min-w-[100px]">Conta</th>
                {weeks.map((w) => (
                  <th key={w} className="text-center font-medium text-muted-foreground pb-2 px-1 min-w-[52px]">{w}</th>
                ))}
                <th className="text-center font-medium text-muted-foreground pb-2 px-1 min-w-[40px]">Média</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map(([accountId, cells]) => {
                const values = cells.map((c) => getValue(c));
                const avg = values.length > 0 ? values.reduce((s, v) => s + v, 0) / values.length : 0;
                const positiveValues = values.filter((v) => v > 0);
                const bestWeek = positiveValues.length > 0 ? cells.reduce((b, c) => getValue(c) > getValue(b) ? c : b, cells[0]).weekLabel : null;
                const worstWeek = positiveValues.length > 1 ? cells.filter((c) => getValue(c) > 0).reduce((w, c) => getValue(c) < getValue(w) ? c : w, cells.filter((c) => getValue(c) > 0)[0]).weekLabel : null;

                return (
                  <tr key={accountId}>
                    <td className="py-1 pr-3 truncate max-w-[120px]" title={cells[0]?.accountName}>
                      {cells[0]?.accountName}
                    </td>
                    {weeks.map((w) => {
                      const cell = cells.find((c) => c.weekLabel === w);
                      const value = getValue(cell);
                      const isBest = w === bestWeek && value > 0;
                      const isWorst = w === worstWeek && value > 0 && weeks.length > 1;
                      return (
                        <td key={w} className="py-1 px-1">
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className={cn(
                                  "rounded px-1.5 py-1 text-center tabular-nums font-medium text-[10px] cursor-default",
                                  getIntensityClass(value),
                                  isBest && "ring-1 ring-emerald-500",
                                  isWorst && "ring-1 ring-red-400"
                                )}>
                                  {formatVal(value)}
                                </div>
                              </TooltipTrigger>
                              <TooltipContent className="text-xs">
                                <p>{cells[0]?.accountName} — {w}</p>
                                <p className="font-medium">{formatTip(value)}</p>
                                {isBest && <p className="text-emerald-500">🏆 Melhor semana</p>}
                                {isWorst && <p className="text-red-400">⚠ Pior semana</p>}
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </td>
                      );
                    })}
                    <td className="py-1 px-1 text-center tabular-nums text-[10px] text-muted-foreground font-medium">
                      {formatVal(avg)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
