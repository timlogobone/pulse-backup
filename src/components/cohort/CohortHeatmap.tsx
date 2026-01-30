import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { CohortHeatmapData } from "@/hooks/useCohortAnalysis";
import { Info, Grid3X3 } from "lucide-react";
import { cn } from "@/lib/utils";

interface CohortHeatmapProps {
  data: CohortHeatmapData[];
  isLoading?: boolean;
}

const getHeatmapColor = (rate: number | null): string => {
  if (rate === null) return "bg-muted/30";
  if (rate >= 100) return "bg-primary/90 text-white";
  if (rate >= 30) return "bg-emerald-500/90 text-white";
  if (rate >= 20) return "bg-emerald-500/60";
  if (rate >= 15) return "bg-amber-500/60";
  if (rate >= 10) return "bg-amber-500/40";
  if (rate >= 5) return "bg-orange-500/40";
  return "bg-red-500/30";
};

export function CohortHeatmap({ data, isLoading }: CohortHeatmapProps) {
  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Heatmap de Retenção</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse h-80 bg-muted rounded" />
        </CardContent>
      </Card>
    );
  }

  if (data.length === 0) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            <Grid3X3 className="h-4 w-4 text-primary" />
            Heatmap de Retenção
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-foreground/50 text-center py-8">
            Carregue a base de clientes para visualizar o heatmap de retenção.
          </p>
        </CardContent>
      </Card>
    );
  }

  const months = ["M0", "M1 (30d)", "M2 (60d)", "M3 (90d)"];

  return (
    <TooltipProvider>
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Grid3X3 className="h-4 w-4 text-primary" />
            <CardTitle className="text-base font-medium">Heatmap de Retenção</CardTitle>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-4 w-4 text-foreground/40 cursor-help" />
              </TooltipTrigger>
              <TooltipContent side="right" className="max-w-sm text-sm">
                <p className="font-medium mb-1">Como ler o heatmap:</p>
                <p>Cada linha é um cohort (mês de 1ª compra). As colunas mostram % de clientes que fizeram nova compra em cada período. Verde = alta retenção, vermelho = baixa.</p>
              </TooltipContent>
            </Tooltip>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className="text-left py-2 px-3 font-medium text-foreground/60">Cohort</th>
                  <th className="text-center py-2 px-2 font-medium text-foreground/60">Clientes</th>
                  {months.map((month) => (
                    <th key={month} className="text-center py-2 px-2 font-medium text-foreground/60 min-w-[80px]">
                      {month}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map((cohort) => (
                  <tr key={cohort.cohortMonth} className="border-t border-border/30">
                    <td className="py-2 px-3 font-medium">{cohort.cohortLabel}</td>
                    <td className="text-center py-2 px-2 tabular-nums text-foreground/70">
                      {cohort.acquired.toLocaleString("pt-BR")}
                    </td>
                    {cohort.months.map((month, idx) => (
                      <td key={idx} className="p-1">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div
                              className={cn(
                                "py-2 px-3 rounded text-center font-medium tabular-nums cursor-help transition-all hover:ring-2 hover:ring-primary/50",
                                getHeatmapColor(month.rate)
                              )}
                            >
                              {month.rate !== null ? `${month.rate.toFixed(1)}%` : "—"}
                            </div>
                          </TooltipTrigger>
                          <TooltipContent side="top" className="text-sm">
                            <p className="font-medium">{cohort.cohortLabel} - {months[idx]}</p>
                            <p className="text-foreground/70">
                              {month.count.toLocaleString("pt-BR")} clientes ({month.rate?.toFixed(1) || 0}%)
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Legend */}
          <div className="mt-4 flex items-center gap-4 text-xs text-foreground/60">
            <span className="font-medium">Legenda:</span>
            <div className="flex items-center gap-1">
              <div className="w-4 h-4 rounded bg-red-500/30" />
              <span>&lt;5%</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-4 h-4 rounded bg-amber-500/40" />
              <span>5-15%</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-4 h-4 rounded bg-emerald-500/60" />
              <span>15-30%</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-4 h-4 rounded bg-emerald-500/90" />
              <span>&gt;30%</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
