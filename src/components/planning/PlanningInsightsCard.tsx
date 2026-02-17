import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Brain, AlertTriangle, Target, Sparkles, RefreshCw, Loader2, Zap, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { MonthDriver } from "@/hooks/useMonthDrivers";
import { useAIInsights, AIInsightsResponse, AIInsight } from "@/hooks/useAIInsights";
import { InsightsSkeleton } from "./InsightsSkeleton";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

interface ExecutedDataMonth {
  revenue?: number;
  revenue_captured?: number;
  orders_captured?: number;
  orders_paid?: number;
  spend?: number;
  sessions?: number;
  conv_rate?: number;
  approval_rate?: number;
  roas?: number;
}

interface PlanningInsightsCardProps {
  monthDrivers: MonthDriver[] | null;
  executedData: Record<number, ExecutedDataMonth>;
  year: number;
  segment?: string | null;
  historicalDrivers?: MonthDriver[] | null;
}

interface InsightDisplay {
  type: "diagnosis" | "risk" | "priority";
  icon: React.ElementType;
  title: string;
  message: string;
  severity: "low" | "medium" | "high";
}

// Fallback static insights when AI is unavailable
function generateFallbackInsights(
  monthDrivers: MonthDriver[] | null,
  executedData: Record<number, ExecutedDataMonth>
): AIInsightsResponse {
  const hasDrivers = monthDrivers && monthDrivers.length > 0;
  const hasExecuted = Object.keys(executedData).length > 0;

  if (!hasDrivers && !hasExecuted) {
    return {
      diagnosis: {
        message: "Configure os drivers e metas mensais para receber análises personalizadas do seu planejamento.",
        severity: "low",
      },
      risk: {
        message: "Sem dados suficientes para análise de riscos.",
        severity: "low",
      },
      priority: {
        message: "Defina metas para identificar prioridades estratégicas.",
        severity: "low",
      },
    };
  }

  // Calculate some basic metrics for fallback
  let totalPlannedSpend = 0;
  let totalPlannedRevenue = 0;
  let avgRetention = 0;
  let driverCount = 0;

  if (monthDrivers) {
    for (const d of monthDrivers) {
      totalPlannedSpend += (d.spend_media || 0) + (d.spend_grupos || 0) + (d.spend_impulso || 0);
      totalPlannedRevenue += ((d.ticket || 0) * ((d.sessions_organic || 0) + ((d.spend_media || 0) / (d.cps_media || 1))) * ((d.conv_rate || 0) / 100));
      avgRetention += d.retention_rate || 0;
      driverCount++;
    }
    avgRetention = driverCount > 0 ? avgRetention / driverCount : 0;
  }

  const plannedRoas = totalPlannedSpend > 0 ? totalPlannedRevenue / totalPlannedSpend : 0;
  const investmentRatio = totalPlannedRevenue > 0 ? (totalPlannedSpend / totalPlannedRevenue) * 100 : 0;

  let diagnosisSeverity: "low" | "medium" | "high" = "low";
  let diagnosisMessage = "Análise em andamento...";

  if (plannedRoas > 15) {
    diagnosisSeverity = "high";
    diagnosisMessage = `Plano agressivo: ROAS esperado de ${plannedRoas.toFixed(1)}x com ${investmentRatio.toFixed(1)}% de investimento sobre receita é muito otimista.`;
  } else if (plannedRoas > 8) {
    diagnosisSeverity = "medium";
    diagnosisMessage = `Plano moderado: ROAS de ${plannedRoas.toFixed(1)}x com ${investmentRatio.toFixed(1)}% de investimento. Requer execução consistente.`;
  } else if (plannedRoas > 0) {
    diagnosisSeverity = "low";
    diagnosisMessage = `Plano conservador: ROAS de ${plannedRoas.toFixed(1)}x com margem segura para variações.`;
  }

  return {
    diagnosis: {
      message: diagnosisMessage,
      severity: diagnosisSeverity,
    },
    risk: {
      message: avgRetention < 20 
        ? `Taxa de retenção baixa (${avgRetention.toFixed(0)}%) aumenta dependência de aquisição.`
        : "Riscos dentro do esperado. Monitore a execução mensal para ajustes táticos.",
      severity: avgRetention < 20 ? "medium" : "low",
    },
    priority: {
      message: avgRetention > 35
        ? `Taxa de retenção de ${avgRetention.toFixed(0)}% permite focar em estratégias de LTV.`
        : "Foco em escalar investimento mantendo eficiência planejada.",
      severity: "low",
    },
  };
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

const insightConfig: Record<
  "diagnosis" | "risk" | "priority",
  { icon: React.ElementType; title: string }
> = {
  diagnosis: { icon: Brain, title: "DIAGNÓSTICO" },
  risk: { icon: AlertTriangle, title: "RISCO PRINCIPAL" },
  priority: { icon: Target, title: "PRIORIDADE" },
};

export function PlanningInsightsCard({
  monthDrivers,
  executedData,
  year,
  segment,
  historicalDrivers,
}: PlanningInsightsCardProps) {
  const { 
    data: aiInsights, 
    isLoading, 
    isFetching,
    isError, 
    refetch, 
    generate,
    hasGenerated,
    dataUpdatedAt,
  } = useAIInsights({
    monthDrivers,
    executedData,
    year,
    segment,
    historicalDrivers,
  });

  // Use AI insights if available, otherwise fallback to static when generated
  const insights = aiInsights || (hasGenerated ? generateFallbackInsights(monthDrivers, executedData) : null);

  // Format timestamp
  const timestampLabel = dataUpdatedAt 
    ? formatDistanceToNow(new Date(dataUpdatedAt), { addSuffix: true, locale: ptBR })
    : null;

  const displayInsights: InsightDisplay[] = insights ? [
    {
      type: "diagnosis",
      icon: insightConfig.diagnosis.icon,
      title: insightConfig.diagnosis.title,
      message: insights.diagnosis.message,
      severity: insights.diagnosis.severity,
    },
    {
      type: "risk",
      icon: insightConfig.risk.icon,
      title: insightConfig.risk.title,
      message: insights.risk.message,
      severity: insights.risk.severity,
    },
    {
      type: "priority",
      icon: insightConfig.priority.icon,
      title: insightConfig.priority.title,
      message: insights.priority.message,
      severity: insights.priority.severity,
    },
  ] : [];

  return (
    <Card className="glass-card overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-border/50 bg-primary/5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <span className="font-semibold text-foreground">Insight da I.A</span>
          <span className="text-xs text-muted-foreground ml-2">
            Análise Cognitiva - {year}
          </span>
          {timestampLabel && hasGenerated && (
            <span className="text-xs text-muted-foreground/70 flex items-center gap-1 ml-2">
              <Clock className="h-3 w-3" />
              {timestampLabel}
            </span>
          )}
          {(isLoading || isFetching) && (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground ml-2" />
          )}
        </div>
        {hasGenerated ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading || isFetching}
            className="h-8 px-2"
          >
            <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
            <span className="ml-1 text-xs">Atualizar</span>
          </Button>
        ) : (
          <Button
            variant="default"
            size="sm"
            onClick={generate}
            disabled={isLoading || isFetching}
            className="h-8 px-3"
          >
            <Zap className={cn("h-4 w-4", isFetching && "animate-spin")} />
            <span className="ml-1 text-xs">Gerar Análise</span>
          </Button>
        )}
      </div>
      <CardContent className="p-0">
        {isLoading || isFetching ? (
          <InsightsSkeleton />
        ) : insights && hasGenerated ? (
          <div className="grid md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border/50">
            {displayInsights.map((insight) => {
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
        ) : (
          <div className="text-center py-10 space-y-3">
            <div className="flex justify-center">
              <div className="p-3 rounded-full bg-primary/10">
                <Sparkles className="h-6 w-6 text-primary" />
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Análise de IA disponível</p>
              <p className="text-xs text-muted-foreground mt-1">
                Clique em "Gerar Análise" para receber diagnóstico, riscos e prioridades do planejamento.
              </p>
            </div>
          </div>
        )}
        {isError && !aiInsights && hasGenerated && (
          <div className="px-6 py-2 bg-destructive/10 text-destructive text-xs">
            Erro ao gerar insights. Usando análise estática.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
