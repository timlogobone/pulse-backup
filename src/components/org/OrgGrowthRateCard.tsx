import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Info, TrendingUp, TrendingDown, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/constants";
import type { GrowthRateEntry } from "@/hooks/useOrgStrategicMetrics";

interface OrgGrowthRateCardProps {
  growthRates: GrowthRateEntry[];
  isAgency: boolean;
}

export function OrgGrowthRateCard({ growthRates, isAgency }: OrgGrowthRateCardProps) {
  if (growthRates.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          Velocidade de Crescimento
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger><Info className="h-3.5 w-3.5 text-muted-foreground" /></TooltipTrigger>
              <TooltipContent className="max-w-sm text-xs leading-relaxed">
                <p className="font-medium mb-1">Como é calculado:</p>
                <p>• <strong>% Crescimento</strong> = (Receita período atual − Receita período anterior) ÷ Receita período anterior</p>
                <p>• <strong>⚡ Aceleração</strong> aparece quando o crescimento atual supera o crescimento do período anterior em +5pp</p>
                <p className="mt-1 text-muted-foreground">Drivers: volume de pedidos e ticket médio influenciam a velocidade. Use o card "Movers & Shakers" para ver qual driver moveu cada conta.</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {growthRates.slice(0, 8).map((entry, i) => (
            <div key={entry.accountId} className="flex items-center gap-3 text-sm">
              <span className="text-muted-foreground tabular-nums w-5 text-right text-xs">{i + 1}.</span>
              <span className="flex-1 truncate text-xs" title={entry.accountName}>
                {entry.accountName}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {formatCurrency(entry.currentRevenue)}
              </span>
              <div className="flex items-center gap-1 min-w-[70px] justify-end">
                {entry.growthPct !== null ? (
                  <span className={cn(
                    "text-xs font-medium tabular-nums flex items-center gap-0.5",
                    entry.growthPct > 0 ? "text-emerald-500" : entry.growthPct < 0 ? "text-red-500" : "text-muted-foreground"
                  )}>
                    {entry.growthPct > 0 ? <TrendingUp className="h-3 w-3" /> : entry.growthPct < 0 ? <TrendingDown className="h-3 w-3" /> : null}
                    {entry.growthPct > 0 ? "+" : ""}{entry.growthPct.toFixed(1)}%
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
                {entry.acceleration !== null && entry.acceleration > 5 && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger>
                        <Zap className="h-3 w-3 text-amber-500" />
                      </TooltipTrigger>
                      <TooltipContent className="text-xs">
                        Acelerando: crescimento aumentou {entry.acceleration.toFixed(1)}pp vs período anterior
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
