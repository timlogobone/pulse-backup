import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Brain, AlertTriangle, Target, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { PlanDrivers, MonthTarget } from "@/hooks/usePlanningData";

interface PlanningInsightsCardProps {
  drivers: PlanDrivers | null;
  targets: MonthTarget[];
  year: number;
}

interface Insight {
  type: "diagnosis" | "risk" | "priority";
  icon: React.ElementType;
  title: string;
  message: string;
  severity: "low" | "medium" | "high";
}

function generateInsights(
  drivers: PlanDrivers | null,
  targets: MonthTarget[],
  year: number
): Insight[] {
  if (!drivers || targets.length === 0) {
    return [
      {
        type: "diagnosis",
        icon: Brain,
        title: "DIAGNÓSTICO",
        message: "Configure os drivers e metas mensais para receber análises personalizadas do seu planejamento.",
        severity: "low",
      },
      {
        type: "risk",
        icon: AlertTriangle,
        title: "RISCO PRINCIPAL",
        message: "Sem dados suficientes para análise de riscos.",
        severity: "low",
      },
      {
        type: "priority",
        icon: Target,
        title: "PRIORIDADE",
        message: "Defina metas para identificar prioridades estratégicas.",
        severity: "low",
      },
    ];
  }

  const totalRevenue = targets.reduce((sum, t) => sum + (t.target_revenue || 0), 0);
  const totalSpend = targets.reduce((sum, t) => sum + (t.target_spend || 0), 0);
  const plannedRoas = totalSpend > 0 ? totalRevenue / totalSpend : 0;
  const investmentRatio = totalRevenue > 0 ? (totalSpend / totalRevenue) * 100 : 0;
  const retentionRate = drivers.retention_rate || 0;
  const conversionRate = drivers.conversion_rate || 0;
  const approvalRate = drivers.approval_rate || 0;

  const insights: Insight[] = [];

  // Diagnosis based on ROAS and investment ratio
  if (plannedRoas > 15) {
    insights.push({
      type: "diagnosis",
      icon: Brain,
      title: "DIAGNÓSTICO",
      message: `Agressivo - plano exige um ROAS faturado de ${plannedRoas.toFixed(1)}x com um investimento em mídia de apenas ${investmentRatio.toFixed(1)}% da receita, o que é extremamente otimista.`,
      severity: "high",
    });
  } else if (plannedRoas > 8) {
    insights.push({
      type: "diagnosis",
      icon: Brain,
      title: "DIAGNÓSTICO",
      message: `Moderado - plano projeta ROAS de ${plannedRoas.toFixed(1)}x com investimento de ${investmentRatio.toFixed(1)}% da receita. Equilibrado mas requer execução consistente.`,
      severity: "medium",
    });
  } else if (plannedRoas > 0) {
    insights.push({
      type: "diagnosis",
      icon: Brain,
      title: "DIAGNÓSTICO",
      message: `Conservador - ROAS planejado de ${plannedRoas.toFixed(1)}x com ${investmentRatio.toFixed(1)}% de investimento sobre receita. Margem segura para variações.`,
      severity: "low",
    });
  } else {
    insights.push({
      type: "diagnosis",
      icon: Brain,
      title: "DIAGNÓSTICO",
      message: "Configure as metas de investimento e receita para análise completa.",
      severity: "low",
    });
  }

  // Risk analysis
  if (retentionRate < 20 && plannedRoas > 10) {
    insights.push({
      type: "risk",
      icon: AlertTriangle,
      title: "RISCO PRINCIPAL",
      message: `Dependência excessiva de aquisição - taxa de retenção de ${retentionRate}% é baixa para sustentar ROAS de ${plannedRoas.toFixed(1)}x. Considere estratégias de fidelização.`,
      severity: "high",
    });
  } else if (conversionRate < 1) {
    insights.push({
      type: "risk",
      icon: AlertTriangle,
      title: "RISCO PRINCIPAL",
      message: `Taxa de conversão de ${conversionRate}% está abaixo do benchmark. Otimize a jornada de compra para reduzir dependência de volume de tráfego.`,
      severity: "medium",
    });
  } else if (investmentRatio < 8 && plannedRoas > 12) {
    insights.push({
      type: "risk",
      icon: AlertTriangle,
      title: "RISCO PRINCIPAL",
      message: `Dependência excessiva de eficiência orgânica ou retenção para compensar baixo investimento em mídia.`,
      severity: "medium",
    });
  } else {
    insights.push({
      type: "risk",
      icon: AlertTriangle,
      title: "RISCO PRINCIPAL",
      message: "Riscos dentro do esperado. Monitore a execução mensal para ajustes táticos.",
      severity: "low",
    });
  }

  // Priority
  if (retentionRate > 35) {
    insights.push({
      type: "priority",
      icon: Target,
      title: "PRIORIDADE",
      message: `Taxa de retenção de ${retentionRate}% é diferencial sólido que permite focar em estratégias de LTV para reduzir pressão sobre aquisição.`,
      severity: "low",
    });
  } else if (approvalRate < 85) {
    insights.push({
      type: "priority",
      icon: Target,
      title: "PRIORIDADE",
      message: `Melhorar taxa de aprovação de ${approvalRate}% pode recuperar até ${((100 - approvalRate) / 100 * totalRevenue * 0.3).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} em receita perdida.`,
      severity: "medium",
    });
  } else {
    insights.push({
      type: "priority",
      icon: Target,
      title: "PRIORIDADE",
      message: `Foco em escalar investimento controlando CPS abaixo de R$ ${(drivers.cps_media || 0).toFixed(2)} para manter eficiência planejada.`,
      severity: "low",
    });
  }

  return insights;
}

const severityStyles = {
  low: "border-l-success/50 bg-success/5",
  medium: "border-l-warning/50 bg-warning/5",
  high: "border-l-destructive/50 bg-destructive/5",
};

const iconStyles = {
  low: "text-success",
  medium: "text-warning",
  high: "text-destructive",
};

export function PlanningInsightsCard({ drivers, targets, year }: PlanningInsightsCardProps) {
  const insights = generateInsights(drivers, targets, year);

  return (
    <Card className="glass-card overflow-hidden">
      <div className="flex items-center gap-2 px-6 py-4 border-b border-border/50 bg-primary/5">
        <Sparkles className="h-5 w-5 text-primary" />
        <span className="font-semibold text-foreground">Insight da I.A</span>
        <span className="text-xs text-muted-foreground ml-2">Crédito do Planejamento - {year}</span>
      </div>
      <CardContent className="p-0">
        <div className="grid md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border/50">
          {insights.map((insight) => {
            const Icon = insight.icon;
            return (
              <div
                key={insight.type}
                className={cn(
                  "p-5 border-l-4 transition-colors",
                  severityStyles[insight.severity]
                )}
              >
                <div className="flex items-center gap-2 mb-3">
                  <Icon className={cn("h-5 w-5", iconStyles[insight.severity])} />
                  <span className="text-xs font-bold tracking-wider text-muted-foreground">
                    {insight.title}
                  </span>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  {insight.message}
                </p>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
