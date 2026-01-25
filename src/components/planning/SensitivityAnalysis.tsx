import React from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { usePlanDrivers, useMonthTargets, calculateSensitivity } from "@/hooks/usePlanningData";
import { Loader2, TrendingUp, TrendingDown } from "lucide-react";

interface SensitivityAnalysisProps {
  year: number;
}

export function SensitivityAnalysis({ year }: SensitivityAnalysisProps) {
  const { data: drivers, isLoading: loadingDrivers } = usePlanDrivers(year);
  const { data: targets, isLoading: loadingTargets } = useMonthTargets(year);

  const isLoading = loadingDrivers || loadingTargets;
  const sensitivity = calculateSensitivity(drivers || null, targets || []);

  const maxImpact = Math.max(...sensitivity.map((s) => Math.abs(s.impact)), 1);

  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!drivers || sensitivity.length === 0) {
    return (
      <Card className="glass-card">
        <CardHeader>
          <CardTitle>Análise de Sensibilidade</CardTitle>
          <CardDescription>
            Configure os drivers e metas para ver a análise de impacto
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-8">
            Preencha os drivers de performance e as metas mensais para calcular a sensibilidade.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card">
      <CardHeader>
        <CardTitle>Análise de Sensibilidade</CardTitle>
        <CardDescription>
          Ranking de drivers por impacto estimado (variação de +10%)
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {sensitivity.map((item, index) => {
            const progressValue = (Math.abs(item.impact) / maxImpact) * 100;
            const isPositive = item.impact >= 0;
            const isTopDriver = index < 2;

            return (
              <div key={item.key} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {isPositive ? (
                      <TrendingUp className={`h-4 w-4 ${isTopDriver ? "text-emerald-500" : "text-muted-foreground"}`} />
                    ) : (
                      <TrendingDown className={`h-4 w-4 ${isTopDriver ? "text-rose-500" : "text-muted-foreground"}`} />
                    )}
                    <span className={`font-medium ${isTopDriver ? "text-foreground" : "text-muted-foreground"}`}>
                      {item.label}
                    </span>
                    {isTopDriver && (
                      <span className="text-xs bg-primary/20 text-primary px-2 py-0.5 rounded-full">
                        Alta prioridade
                      </span>
                    )}
                  </div>
                  <span className={`tabular-nums text-sm ${isPositive ? "text-emerald-500" : "text-rose-500"}`}>
                    {isPositive ? "+" : ""}
                    {new Intl.NumberFormat("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                      notation: "compact",
                    }).format(item.impact)}
                  </span>
                </div>
                <Progress
                  value={progressValue}
                  className={`h-2 ${isPositive ? "[&>div]:bg-emerald-500" : "[&>div]:bg-rose-500"}`}
                />
              </div>
            );
          })}
        </div>

        <div className="mt-6 p-4 bg-muted/30 rounded-lg">
          <p className="text-sm text-muted-foreground">
            <strong>Como interpretar:</strong> Os drivers no topo têm maior impacto potencial na receita.
            Foque em melhorar a <strong>Taxa de Conversão</strong> e <strong>Ticket Médio</strong> para
            maximizar resultados.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
