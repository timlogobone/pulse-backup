import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Sparkles, RefreshCw, Brain, AlertTriangle, Target, Zap, Clock } from "lucide-react";
import { useDailyAIInsights, DailyAIInsight, DailyAIInsightsResponse } from "@/hooks/useDailyAIInsights";
import { MONTHS_PT } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

interface MtdTotals {
  revenue: number;
  spend: number;
  sessions: number;
  orders_approved: number;
  roas: number | null;
  cps: number | null;
  conv_rate: number | null;
  ticket: number | null;
  spend_facebook?: number;
  spend_google?: number;
  sessions_facebook?: number;
  sessions_google?: number;
  sessions_organic?: number;
}

interface PlannedData {
  revenue: number;
  spend: number;
  orders: number;
  sessions: number;
  roas: number;
}

interface WeeklyMetric {
  week: number;
  revenue: number;
  spend: number;
  roas: number | null;
}

interface DailyInsightsCardProps {
  year: number;
  month: number;
  currentDay: number;
  daysInMonth: number;
  mtdTotals: MtdTotals;
  plannedData: PlannedData | null;
  weeklyMetrics: WeeklyMetric[];
}

function InsightsSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="space-y-3 p-4 rounded-lg bg-muted/30">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-5 rounded" />
            <Skeleton className="h-4 w-24" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}

const InsightItem = React.forwardRef<HTMLDivElement, { 
  icon: React.ElementType; 
  title: string; 
  insight: DailyAIInsight;
}>(({ icon: Icon, title, insight }, ref) => {
  const severityColors = {
    low: "text-green-500 bg-green-500/10 border-green-500/20",
    medium: "text-amber-500 bg-amber-500/10 border-amber-500/20",
    high: "text-red-500 bg-red-500/10 border-red-500/20",
  };

  const severityLabels = {
    low: "OK",
    medium: "Atenção",
    high: "Crítico",
  };

  return (
    <div 
      ref={ref}
      className={cn(
        "p-4 rounded-lg border transition-colors",
        severityColors[insight.severity]
      )}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4" />
          <span className="text-sm font-medium">{title}</span>
        </div>
        <span className={cn(
          "text-xs px-2 py-0.5 rounded-full font-medium",
          insight.severity === "low" && "bg-green-500/20 text-green-400",
          insight.severity === "medium" && "bg-amber-500/20 text-amber-400",
          insight.severity === "high" && "bg-red-500/20 text-red-400"
        )}>
          {severityLabels[insight.severity]}
        </span>
      </div>
      <p className="text-sm text-foreground/80 leading-relaxed">
        {insight.message}
      </p>
    </div>
  );
});

InsightItem.displayName = "InsightItem";

// Static fallback insights when AI is not available
function generateStaticInsights(
  mtdTotals: MtdTotals, 
  plannedData: PlannedData | null,
  currentDay: number,
  daysInMonth: number
): DailyAIInsightsResponse {
  const pctComplete = (currentDay / daysInMonth) * 100;
  
  // Revenue gap calculation
  let revenueGap = 0;
  if (plannedData && plannedData.revenue > 0) {
    const proRataTarget = (plannedData.revenue * currentDay) / daysInMonth;
    revenueGap = mtdTotals.revenue > 0 ? ((mtdTotals.revenue - proRataTarget) / proRataTarget) * 100 : -100;
  }

  // Diagnosis
  const diagnosisSeverity = revenueGap >= 0 ? "low" : revenueGap > -15 ? "medium" : "high";
  const diagnosisMessage = revenueGap >= 0
    ? `Performance sólida: receita MTD ${revenueGap.toFixed(0)}% acima do esperado para o dia ${currentDay}.`
    : `Atenção: receita MTD ${Math.abs(revenueGap).toFixed(0)}% abaixo do ritmo necessário para a meta.`;

  // Risk
  const daysRemaining = daysInMonth - currentDay;
  const riskSeverity = revenueGap >= -5 ? "low" : revenueGap > -20 ? "medium" : "high";
  const riskMessage = plannedData
    ? `${daysRemaining} dias restantes. ${revenueGap >= 0 ? "Projeção acima da meta." : "Necessário acelerar para recuperar gap."}`
    : "Meta mensal não definida. Configure o planejamento para análise de risco.";

  // Priority
  const prioritySeverity = mtdTotals.roas && mtdTotals.roas < 5 ? "high" : "medium";
  const priorityMessage = mtdTotals.roas && mtdTotals.roas < 5
    ? `ROAS de ${mtdTotals.roas.toFixed(1)}x abaixo do ideal. Revisar mix de canais e otimização de campanhas.`
    : "Manter ritmo de investimento e monitorar eficiência dos canais.";

  return {
    diagnosis: { message: diagnosisMessage, severity: diagnosisSeverity },
    risks: { message: riskMessage, severity: riskSeverity },
    actions: { message: priorityMessage, severity: prioritySeverity },
    risk: { message: riskMessage, severity: riskSeverity },
    priority: { message: priorityMessage, severity: prioritySeverity },
    checklist: { items: [] },
    decision: { title: "", option_a: "", option_b: "", recommendation: "" },
    confidence: { level: "media", reason: "Fallback estático" },
  };
}

export function DailyInsightsCard({
  year,
  month,
  currentDay,
  daysInMonth,
  mtdTotals,
  plannedData,
  weeklyMetrics,
}: DailyInsightsCardProps) {
  const { 
    data: aiInsights, 
    isLoading, 
    isFetching,
    refetch, 
    isError,
    generate,
    hasGenerated,
    dataUpdatedAt,
  } = useDailyAIInsights({
    year,
    month,
    currentDay,
    daysInMonth,
    mtdTotals,
    plannedData,
    weeklyMetrics,
  });

  // Use AI insights or fallback to static when generated
  const insights = aiInsights || (hasGenerated ? generateStaticInsights(mtdTotals, plannedData, currentDay, daysInMonth) : null);

  const hasData = mtdTotals.revenue > 0 || mtdTotals.spend > 0 || mtdTotals.sessions > 0;

  // Format timestamp
  const timestampLabel = dataUpdatedAt 
    ? formatDistanceToNow(new Date(dataUpdatedAt), { addSuffix: true, locale: ptBR })
    : null;

  if (!hasData) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <CardTitle className="text-base">Insight da I.A</CardTitle>
            </div>
            <span className="text-xs text-muted-foreground">Análise Cognitiva</span>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-6">
            Sem dados suficientes para análise. Adicione dados diários para gerar insights.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">Insight da I.A</CardTitle>
            <span className="text-xs text-muted-foreground">
              Análise Cognitiva - {MONTHS_PT[month - 1]} {year}
            </span>
            {timestampLabel && hasGenerated && (
              <span className="text-xs text-muted-foreground/70 flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {timestampLabel}
              </span>
            )}
          </div>
          {hasGenerated ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              disabled={isLoading || isFetching}
              className="h-8 gap-1.5"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
              <span className="text-xs">Atualizar</span>
            </Button>
          ) : (
            <Button
              variant="default"
              size="sm"
              onClick={generate}
              disabled={isLoading || isFetching}
              className="h-8 gap-1.5"
            >
              <Zap className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
              <span className="text-xs">Gerar Análise</span>
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {isLoading || isFetching ? (
          <InsightsSkeleton />
        ) : insights && hasGenerated ? (
          <div className="grid gap-4 md:grid-cols-3">
            <InsightItem
              icon={Brain}
              title="Diagnóstico"
              insight={insights.diagnosis}
            />
            <InsightItem
              icon={AlertTriangle}
              title="Risco da Meta"
              insight={insights.risks || insights.risk || { message: "-", severity: "low" }}
            />
            <InsightItem
              icon={Target}
              title="Ação Prioritária"
              insight={insights.actions || insights.priority || { message: "-", severity: "low" }}
            />
          </div>
        ) : (
          <div className="text-center py-8 space-y-3">
            <div className="flex justify-center">
              <div className="p-3 rounded-full bg-primary/10">
                <Sparkles className="h-6 w-6 text-primary" />
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Análise de IA disponível</p>
              <p className="text-xs text-muted-foreground mt-1">
                Clique em "Gerar Análise" para receber diagnóstico, riscos e ações do mês.
              </p>
            </div>
          </div>
        )}
        {isError && hasGenerated && (
          <p className="text-xs text-muted-foreground text-center mt-2">
            Usando análise estática. Clique em Atualizar para tentar novamente.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
