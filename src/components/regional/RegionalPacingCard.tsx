import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { RegionalPerformanceData } from "@/hooks/useRegionalAdsPerformance";
import { QuadrantType, QUADRANT_CONFIG, REGIONAL_BENCHMARKS } from "@/lib/regionalConstants";

interface RegionalPacingCardProps {
  data: RegionalPerformanceData[];
  totalRevenue: number;
  totalSpend: number;
}

interface PacingSuggestion {
  state: string;
  stateName: string;
  currentSpend: number;
  suggestedChange: number; // percentage change
  reason: string;
  type: "increase" | "decrease";
}

function calculatePacingSuggestions(
  data: RegionalPerformanceData[],
  totalRevenue: number,
  totalSpend: number
): { toIncrease: PacingSuggestion[]; toDecrease: PacingSuggestion[] } {
  const suggestions: PacingSuggestion[] = [];

  for (const state of data) {
    if (state.estimatedSpend === 0 && state.revenue === 0) continue;

    const spendShare = totalSpend > 0 ? (state.estimatedSpend / totalSpend) * 100 : 0;
    const revenueShare = totalRevenue > 0 ? (state.revenue / totalRevenue) * 100 : 0;
    const efficiencyIndex = spendShare > 0 ? revenueShare / spendShare : 0;
    const marginPct = state.marginPct;

    // Calculate suggested changes based on quadrant logic
    if (
      efficiencyIndex >= REGIONAL_BENCHMARKS.MIN_EFFICIENCY_INDEX_SCALE &&
      marginPct <= REGIONAL_BENCHMARKS.GOOD_ADS_MARGIN_PCT &&
      revenueShare >= REGIONAL_BENCHMARKS.MIN_SALES_SHARE_PCT
    ) {
      // ESCALAR: +10% a +30%
      const changePercent = Math.min(30, Math.round((efficiencyIndex - 1) * 20 + 10));
      suggestions.push({
        state: state.state,
        stateName: state.stateName,
        currentSpend: state.estimatedSpend,
        suggestedChange: changePercent,
        reason: `Eficiência ${efficiencyIndex.toFixed(2)}x, margem ${marginPct.toFixed(1)}%`,
        type: "increase",
      });
    } else if (
      efficiencyIndex <= REGIONAL_BENCHMARKS.MAX_EFFICIENCY_INDEX_CUT &&
      marginPct >= REGIONAL_BENCHMARKS.BAD_ADS_MARGIN_PCT
    ) {
      // CORTAR: -20% a -60%
      const changePercent = Math.min(60, Math.round((1 - efficiencyIndex) * 40 + 20));
      suggestions.push({
        state: state.state,
        stateName: state.stateName,
        currentSpend: state.estimatedSpend,
        suggestedChange: -changePercent,
        reason: `Eficiência ${efficiencyIndex.toFixed(2)}x, margem ${marginPct.toFixed(1)}%`,
        type: "decrease",
      });
    } else if (
      revenueShare >= REGIONAL_BENCHMARKS.HIGH_SALES_SHARE_PCT &&
      marginPct >= REGIONAL_BENCHMARKS.BAD_ADS_MARGIN_PCT
    ) {
      // OTIMIZAR: manter ou -10%
      suggestions.push({
        state: state.state,
        stateName: state.stateName,
        currentSpend: state.estimatedSpend,
        suggestedChange: -10,
        reason: `Alta venda (${revenueShare.toFixed(1)}%), mas margem ruim (${marginPct.toFixed(1)}%)`,
        type: "decrease",
      });
    } else if (
      revenueShare < REGIONAL_BENCHMARKS.LOW_SALES_SHARE_PCT &&
      marginPct <= REGIONAL_BENCHMARKS.GOOD_ADS_MARGIN_PCT &&
      state.estimatedSpend > 0
    ) {
      // TESTAR: +5% a +15%
      suggestions.push({
        state: state.state,
        stateName: state.stateName,
        currentSpend: state.estimatedSpend,
        suggestedChange: 10,
        reason: `Boa margem (${marginPct.toFixed(1)}%), potencial de escala`,
        type: "increase",
      });
    }
  }

  // Sort and limit
  const toIncrease = suggestions
    .filter((s) => s.type === "increase")
    .sort((a, b) => b.suggestedChange - a.suggestedChange)
    .slice(0, 5);

  const toDecrease = suggestions
    .filter((s) => s.type === "decrease")
    .sort((a, b) => a.suggestedChange - b.suggestedChange)
    .slice(0, 5);

  return { toIncrease, toDecrease };
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function RegionalPacingCard({ data, totalRevenue, totalSpend }: RegionalPacingCardProps) {
  const { toIncrease, toDecrease } = calculatePacingSuggestions(data, totalRevenue, totalSpend);

  if (toIncrease.length === 0 && toDecrease.length === 0) {
    return null;
  }

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Sugestão de Ajuste de Verba</CardTitle>
        <p className="text-xs text-muted-foreground">
          Baseado em eficiência e margem ads • Recomendação apenas, não executa automaticamente
        </p>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Increase column */}
          <div className="space-y-2">
            <h4 className="text-sm font-medium flex items-center gap-2 text-emerald-400">
              <TrendingUp className="h-4 w-4" />
              Aumentar Investimento
            </h4>
            {toIncrease.length === 0 ? (
              <p className="text-xs text-muted-foreground py-2">
                Nenhuma UF elegível para aumento
              </p>
            ) : (
              <div className="space-y-2">
                {toIncrease.map((item) => (
                  <div
                    key={item.state}
                    className="flex items-center justify-between p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{item.state}</span>
                        <Badge variant="outline" className="text-xs bg-emerald-500/20 text-emerald-400 border-emerald-500/30">
                          +{item.suggestedChange}%
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground truncate mt-0.5">
                        {item.reason}
                      </p>
                    </div>
                    <div className="text-right text-xs ml-2">
                      <p className="text-muted-foreground">{formatCurrency(item.currentSpend)}</p>
                      <p className="text-emerald-400 flex items-center gap-1">
                        <ArrowRight className="h-3 w-3" />
                        {formatCurrency(item.currentSpend * (1 + item.suggestedChange / 100))}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Decrease column */}
          <div className="space-y-2">
            <h4 className="text-sm font-medium flex items-center gap-2 text-red-400">
              <TrendingDown className="h-4 w-4" />
              Reduzir Investimento
            </h4>
            {toDecrease.length === 0 ? (
              <p className="text-xs text-muted-foreground py-2">
                Nenhuma UF elegível para redução
              </p>
            ) : (
              <div className="space-y-2">
                {toDecrease.map((item) => (
                  <div
                    key={item.state}
                    className="flex items-center justify-between p-2 rounded-lg bg-red-500/10 border border-red-500/20"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{item.state}</span>
                        <Badge variant="outline" className="text-xs bg-red-500/20 text-red-400 border-red-500/30">
                          {item.suggestedChange}%
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground truncate mt-0.5">
                        {item.reason}
                      </p>
                    </div>
                    <div className="text-right text-xs ml-2">
                      <p className="text-muted-foreground">{formatCurrency(item.currentSpend)}</p>
                      <p className="text-red-400 flex items-center gap-1">
                        <ArrowRight className="h-3 w-3" />
                        {formatCurrency(item.currentSpend * (1 + item.suggestedChange / 100))}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
