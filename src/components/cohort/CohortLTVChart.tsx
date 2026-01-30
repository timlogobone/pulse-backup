import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { CohortLTVData } from "@/hooks/useCohortAnalysis";
import { Info, DollarSign } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Cell } from "recharts";

interface CohortLTVChartProps {
  data: CohortLTVData[];
  isLoading?: boolean;
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

export function CohortLTVChart({ data, isLoading }: CohortLTVChartProps) {
  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">LTV por Cohort</CardTitle>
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
            <DollarSign className="h-4 w-4 text-primary" />
            LTV por Cohort
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-foreground/50 text-center py-8">
            Dados insuficientes para gerar gráfico de LTV.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Calculate average for color coding
  const avgLTV = data.reduce((sum, d) => sum + d.avgLTV, 0) / data.length;

  // Find best and worst
  const bestCohort = data.reduce((best, d) => d.avgLTV > best.avgLTV ? d : best, data[0]);
  const worstCohort = data.reduce((worst, d) => d.avgLTV < worst.avgLTV ? d : worst, data[0]);

  return (
    <TooltipProvider>
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-primary" />
            <CardTitle className="text-base font-medium">LTV por Cohort</CardTitle>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-4 w-4 text-foreground/40 cursor-help" />
              </TooltipTrigger>
              <TooltipContent side="right" className="max-w-sm text-sm">
                <p className="font-medium mb-1">LTV = Lifetime Value</p>
                <p>Valor médio gasto por cliente de cada cohort até hoje. Cohorts mais antigos tendem a ter LTV maior (mais tempo para acumular). Compare para identificar qualidade de aquisição.</p>
              </TooltipContent>
            </Tooltip>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                <XAxis 
                  dataKey="cohortLabel" 
                  stroke="hsl(var(--foreground))" 
                  opacity={0.5}
                  fontSize={12}
                />
                <YAxis 
                  stroke="hsl(var(--foreground))" 
                  opacity={0.5}
                  fontSize={12}
                  tickFormatter={(value) => formatCurrency(value)}
                />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--background))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                  labelStyle={{ color: "hsl(var(--foreground))" }}
                  formatter={(value: number) => [formatCurrency(value), "LTV Médio"]}
                />
                <Bar dataKey="avgLTV" radius={[4, 4, 0, 0]}>
                  {data.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={
                        entry.avgLTV >= avgLTV * 1.2 
                          ? "hsl(142, 76%, 36%)" 
                          : entry.avgLTV <= avgLTV * 0.8 
                            ? "hsl(0, 84%, 60%)"
                            : "hsl(var(--primary))"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Summary */}
          <div className="mt-4 grid grid-cols-3 gap-4 text-center">
            <div className="p-3 bg-muted/30 rounded-lg">
              <p className="text-xs text-foreground/60 mb-1">Média Geral</p>
              <p className="text-lg font-semibold text-foreground tabular-nums">
                {formatCurrency(avgLTV)}
              </p>
            </div>
            <div className="p-3 bg-emerald-500/10 rounded-lg border border-emerald-500/30">
              <p className="text-xs text-foreground/60 mb-1">Melhor: {bestCohort.cohortLabel}</p>
              <p className="text-lg font-semibold text-emerald-500 tabular-nums">
                {formatCurrency(bestCohort.avgLTV)}
              </p>
            </div>
            <div className="p-3 bg-red-500/10 rounded-lg border border-red-500/30">
              <p className="text-xs text-foreground/60 mb-1">Pior: {worstCohort.cohortLabel}</p>
              <p className="text-lg font-semibold text-red-500 tabular-nums">
                {formatCurrency(worstCohort.avgLTV)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
