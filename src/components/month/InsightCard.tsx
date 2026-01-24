import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, TrendingDown, Zap, Brain } from "lucide-react";
import { cn } from "@/lib/utils";
import { MonthPacingData } from "@/hooks/useMonthPacing";

interface InsightCardProps {
  data: MonthPacingData;
}

interface Insight {
  type: "diagnosis" | "risk" | "priority";
  title: string;
  message: string;
  severity: "low" | "medium" | "high";
}

function generateInsights(data: MonthPacingData): Insight[] {
  const insights: Insight[] = [];
  const { mtd, target, projection, weeks } = data;

  const progressPercent = projection.daysElapsed / (projection.daysElapsed + projection.daysRemaining);
  const revenueProgressPercent = target.revenue > 0 ? mtd.revenue / target.revenue : 0;

  // Diagnosis
  let diagnosis: Insight;
  if (projection.status === "ahead") {
    diagnosis = {
      type: "diagnosis",
      title: "Performance Positiva",
      message: `O mês está ${((revenueProgressPercent - progressPercent) * 100).toFixed(0)}% acima do ritmo esperado. Continue monitorando para manter a tendência.`,
      severity: "low",
    };
  } else if (projection.status === "behind") {
    diagnosis = {
      type: "diagnosis",
      title: "Atenção Necessária",
      message: `O mês está ${((progressPercent - revenueProgressPercent) * 100).toFixed(0)}% abaixo do ritmo esperado. Ações corretivas são recomendadas.`,
      severity: "high",
    };
  } else {
    diagnosis = {
      type: "diagnosis",
      title: "Performance Estável",
      message: "O mês está seguindo dentro do ritmo planejado. Mantenha as estratégias atuais.",
      severity: "medium",
    };
  }
  insights.push(diagnosis);

  // Risk - Check ROAS
  if (target.roasPlan > 0 && mtd.roas < target.roasPlan && progressPercent > 0.3) {
    insights.push({
      type: "risk",
      title: "ROAS Abaixo do Plano",
      message: `ROAS atual (${mtd.roas.toFixed(2)}x) está abaixo do planejado (${target.roasPlan.toFixed(2)}x). Revise a eficiência dos canais.`,
      severity: "high",
    });
  }

  // Check weekly concentration
  const maxWeekShare = Math.max(...weeks.map((w) => w.realShare));
  const avgWeekShare = 0.25;
  if (maxWeekShare > avgWeekShare + 0.1) {
    const concentratedWeek = weeks.find((w) => w.realShare === maxWeekShare);
    insights.push({
      type: "risk",
      title: "Concentração de Receita",
      message: `A ${concentratedWeek?.week} concentra ${(maxWeekShare * 100).toFixed(0)}% da receita. Distribua melhor para reduzir riscos.`,
      severity: "medium",
    });
  }

  // Priority
  if (projection.avgPerDayNeeded > 0) {
    insights.push({
      type: "priority",
      title: "Meta Diária Ajustada",
      message: `Para bater a meta, você precisa faturar R$ ${projection.avgPerDayNeeded.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}/dia nos próximos ${projection.daysRemaining} dias.`,
      severity: projection.status === "behind" ? "high" : "medium",
    });
  }

  return insights;
}

export function InsightCard({ data }: InsightCardProps) {
  const insights = generateInsights(data);

  const severityConfig = {
    low: {
      bg: "bg-emerald-500/10",
      border: "border-emerald-500/20",
      text: "text-emerald-500",
    },
    medium: {
      bg: "bg-amber-500/10",
      border: "border-amber-500/20",
      text: "text-amber-500",
    },
    high: {
      bg: "bg-rose-500/10",
      border: "border-rose-500/20",
      text: "text-rose-500",
    },
  };

  const typeIcons = {
    diagnosis: Brain,
    risk: AlertTriangle,
    priority: Zap,
  };

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Brain className="h-5 w-5" />
          Insights IA
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {insights.map((insight, index) => {
          const config = severityConfig[insight.severity];
          const Icon = typeIcons[insight.type];

          return (
            <div
              key={index}
              className={cn(
                "p-4 rounded-lg border",
                config.bg,
                config.border
              )}
            >
              <div className="flex items-start gap-3">
                <div className={cn("mt-0.5", config.text)}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-medium text-foreground">{insight.title}</h4>
                    <Badge
                      variant="outline"
                      className={cn("text-xs", config.border, config.text)}
                    >
                      {insight.type === "diagnosis" && "Diagnóstico"}
                      {insight.type === "risk" && "Risco"}
                      {insight.type === "priority" && "Prioridade"}
                    </Badge>
                  </div>
                  <p className="text-sm text-foreground/70">{insight.message}</p>
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
