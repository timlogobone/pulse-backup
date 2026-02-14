import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/constants";
import type { WeeklyHeatCell } from "@/hooks/useOrgStrategicMetrics";

interface OrgWeeklyHeatmapCardProps {
  heatmap: WeeklyHeatCell[];
}

export function OrgWeeklyHeatmapCard({ heatmap }: OrgWeeklyHeatmapCardProps) {
  if (heatmap.length === 0) return null;

  // Group by account
  const accountMap = new Map<string, WeeklyHeatCell[]>();
  for (const cell of heatmap) {
    if (!accountMap.has(cell.accountId)) accountMap.set(cell.accountId, []);
    accountMap.get(cell.accountId)!.push(cell);
  }

  // Get unique weeks
  const weeks = Array.from(new Set(heatmap.map((c) => c.weekLabel))).sort();

  // Find max revenue for intensity scale
  const maxRevenue = Math.max(...heatmap.map((c) => c.revenue), 1);

  const getIntensityClass = (revenue: number): string => {
    const ratio = revenue / maxRevenue;
    if (ratio >= 0.8) return "bg-emerald-500/80 text-white";
    if (ratio >= 0.6) return "bg-emerald-500/50 text-foreground";
    if (ratio >= 0.4) return "bg-emerald-500/30 text-foreground";
    if (ratio >= 0.2) return "bg-emerald-500/15 text-foreground";
    if (ratio > 0) return "bg-muted text-muted-foreground";
    return "bg-muted/50 text-muted-foreground";
  };

  const accounts = Array.from(accountMap.entries()).slice(0, 8);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          Heatmap Semanal
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger><Info className="h-3.5 w-3.5 text-muted-foreground" /></TooltipTrigger>
              <TooltipContent className="max-w-xs text-xs">
                Mapa de calor mostrando receita por semana ISO. Verde mais intenso = maior receita relativa.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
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
              </tr>
            </thead>
            <tbody>
              {accounts.map(([accountId, cells]) => (
                <tr key={accountId}>
                  <td className="py-1 pr-3 truncate max-w-[120px]" title={cells[0]?.accountName}>
                    {cells[0]?.accountName}
                  </td>
                  {weeks.map((w) => {
                    const cell = cells.find((c) => c.weekLabel === w);
                    const revenue = cell?.revenue || 0;
                    return (
                      <td key={w} className="py-1 px-1">
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className={cn(
                                "rounded px-1.5 py-1 text-center tabular-nums font-medium text-[10px] cursor-default",
                                getIntensityClass(revenue)
                              )}>
                                {revenue >= 1000 ? `${(revenue / 1000).toFixed(0)}k` : revenue > 0 ? revenue.toFixed(0) : "—"}
                              </div>
                            </TooltipTrigger>
                            <TooltipContent className="text-xs">
                              <p>{cells[0]?.accountName} — {w}</p>
                              <p className="font-medium">{formatCurrency(revenue)}</p>
                              {cell?.revenueChange !== null && cell?.revenueChange !== undefined && (
                                <p className={cell.revenueChange >= 0 ? "text-emerald-500" : "text-red-500"}>
                                  {cell.revenueChange >= 0 ? "+" : ""}{cell.revenueChange.toFixed(1)}% vs semana anterior
                                </p>
                              )}
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
