import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { SurvivalCurveData } from "@/hooks/useCohortAnalysis";
import { Info, TrendingDown } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend } from "recharts";

interface SurvivalCurveProps {
  data: SurvivalCurveData[];
  isLoading?: boolean;
}

export function SurvivalCurve({ data, isLoading }: SurvivalCurveProps) {
  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Curva de Sobrevivência</CardTitle>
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
            <TrendingDown className="h-4 w-4 text-primary" />
            Curva de Sobrevivência
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-foreground/50 text-center py-8">
            Dados insuficientes para gerar curvas de sobrevivência.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Transform data for Recharts
  const chartData = data[0]?.points.map((_, dayIdx) => {
    const point: Record<string, number | string> = {
      day: data[0].points[dayIdx].day,
      dayLabel: `${data[0].points[dayIdx].day}d`,
    };
    
    data.forEach((cohort) => {
      point[cohort.cohortLabel] = cohort.points[dayIdx]?.survivalRate || 0;
    });
    
    return point;
  }) || [];

  return (
    <TooltipProvider>
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <TrendingDown className="h-4 w-4 text-primary" />
            <CardTitle className="text-base font-medium">Curva de Sobrevivência</CardTitle>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-4 w-4 text-foreground/40 cursor-help" />
              </TooltipTrigger>
              <TooltipContent side="right" className="max-w-sm text-sm">
                <p className="font-medium mb-1">Como interpretar:</p>
                <p>Mostra % de clientes "vivos" (ativos) ao longo do tempo. Quedas acentuadas indicam momentos críticos de churn. Compare cohorts para ver se a retenção está melhorando.</p>
              </TooltipContent>
            </Tooltip>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                <XAxis 
                  dataKey="dayLabel" 
                  stroke="hsl(var(--foreground))" 
                  opacity={0.5}
                  fontSize={12}
                />
                <YAxis 
                  stroke="hsl(var(--foreground))" 
                  opacity={0.5}
                  fontSize={12}
                  tickFormatter={(value) => `${value}%`}
                  domain={[0, 100]}
                />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--background))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                  labelStyle={{ color: "hsl(var(--foreground))" }}
                  formatter={(value: number) => [`${value.toFixed(1)}%`, ""]}
                />
                <Legend />
                {data.map((cohort) => (
                  <Line
                    key={cohort.cohortLabel}
                    type="monotone"
                    dataKey={cohort.cohortLabel}
                    stroke={cohort.color}
                    strokeWidth={2}
                    dot={{ fill: cohort.color, strokeWidth: 0, r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Insight */}
          <div className="mt-4 p-3 bg-muted/30 rounded-lg border border-border/50">
            <p className="text-sm text-foreground/70">
              <span className="font-medium text-foreground">💡 Insight:</span>{" "}
              A maior queda de retenção geralmente ocorre entre 30-60 dias. Cohorts com queda mais suave 
              indicam melhor experiência pós-compra ou campanhas de reativação eficientes.
            </p>
          </div>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
