import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Sparkles, RefreshCw, Brain, AlertTriangle, Target, Clock, Sun } from "lucide-react";
import { useDailyAIInsights, DailyAIInsight } from "@/hooks/useDailyAIInsights";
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

interface MorningBriefingProps {
  year: number;
  month: number;
  currentDay: number;
  daysInMonth: number;
  mtdTotals: MtdTotals;
  plannedData: PlannedData | null;
  weeklyMetrics: WeeklyMetric[];
  accountName?: string;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

function generateStaticBriefing(
  mtdTotals: MtdTotals,
  plannedData: PlannedData | null,
  currentDay: number,
  daysInMonth: number
): { diagnosis: DailyAIInsight; risk: DailyAIInsight; priority: DailyAIInsight } {
  const pctComplete = (currentDay / daysInMonth) * 100;
  let revenueGap = 0;
  if (plannedData && plannedData.revenue > 0) {
    const proRataTarget = (plannedData.revenue * currentDay) / daysInMonth;
    revenueGap = mtdTotals.revenue > 0 ? ((mtdTotals.revenue - proRataTarget) / proRataTarget) * 100 : -100;
  }

  const diagnosisSeverity = revenueGap >= 0 ? "low" : revenueGap > -15 ? "medium" : "high";
  const diagnosisMessage = revenueGap >= 0
    ? `Performance sólida: receita MTD ${revenueGap.toFixed(0)}% acima do esperado para o dia ${currentDay}.`
    : `Atenção: receita MTD ${Math.abs(revenueGap).toFixed(0)}% abaixo do ritmo necessário para a meta.`;

  const daysRemaining = daysInMonth - currentDay;
  const riskSeverity = revenueGap >= -5 ? "low" : revenueGap > -20 ? "medium" : "high";
  const riskMessage = plannedData
    ? `${daysRemaining} dias restantes. ${revenueGap >= 0 ? "Projeção acima da meta." : "Necessário acelerar para recuperar gap."}`
    : "Meta mensal não definida. Configure o planejamento para análise de risco.";

  const prioritySeverity = mtdTotals.roas && mtdTotals.roas < 5 ? "high" : "medium";
  const priorityMessage = mtdTotals.roas && mtdTotals.roas < 5
    ? `ROAS de ${mtdTotals.roas.toFixed(1)}x abaixo do ideal. Revisar mix de canais e otimização de campanhas.`
    : "Manter ritmo de investimento e monitorar eficiência dos canais.";

  return {
    diagnosis: { message: diagnosisMessage, severity: diagnosisSeverity },
    risk: { message: riskMessage, severity: riskSeverity },
    priority: { message: priorityMessage, severity: prioritySeverity },
  };
}

const severityStyles = {
  low: "border-emerald-500/30 bg-emerald-500/5 text-emerald-400",
  medium: "border-amber-500/30 bg-amber-500/5 text-amber-400",
  high: "border-red-500/30 bg-red-500/5 text-red-400",
};

export function MorningBriefing({
  year,
  month,
  currentDay,
  daysInMonth,
  mtdTotals,
  plannedData,
  weeklyMetrics,
  accountName,
}: MorningBriefingProps) {
  const {
    data: aiInsights,
    isLoading,
    isFetching,
    refetch,
    isError,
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
    accountName,
  });

  const insights = aiInsights || (isError ? generateStaticBriefing(mtdTotals, plannedData, currentDay, daysInMonth) : null);
  const hasData = mtdTotals.revenue > 0 || mtdTotals.spend > 0 || mtdTotals.sessions > 0;

  const timestampLabel = dataUpdatedAt
    ? formatDistanceToNow(new Date(dataUpdatedAt), { addSuffix: true, locale: ptBR })
    : null;

  if (!hasData) return null;

  const greeting = getGreeting();

  return (
    <Card className="border-primary/20 bg-gradient-to-r from-primary/5 to-transparent">
      <CardContent className="pt-5 pb-4 px-5">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-primary/10">
              <Sun className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {greeting}{accountName ? ` — ${accountName}` : ""} — {MONTHS_PT[month - 1]} {year}, dia {currentDay}
              </h3>
              <p className="text-xs text-muted-foreground">
                COO Cognitivo · Análise automática
                {timestampLabel && <> · <Clock className="h-3 w-3 inline" /> {timestampLabel}</>}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading || isFetching}
            className="h-7 gap-1 text-xs"
          >
            <RefreshCw className={cn("h-3 w-3", isFetching && "animate-spin")} />
            Atualizar
          </Button>
        </div>

        {/* Insights Grid */}
        {isLoading || isFetching ? (
          <div className="grid gap-3 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="space-y-2 p-3 rounded-lg bg-muted/20">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            ))}
          </div>
        ) : insights ? (
          <div className="grid gap-3 md:grid-cols-3">
            {[
              { icon: Brain, label: "Diagnóstico", data: insights.diagnosis },
              { icon: AlertTriangle, label: "Risco", data: insights.risk },
              { icon: Target, label: "Missão do Dia", data: insights.priority },
            ].map(({ icon: Icon, label, data }) => (
              <div
                key={label}
                className={cn(
                  "p-3 rounded-lg border transition-colors",
                  severityStyles[data.severity]
                )}
              >
                <div className="flex items-center gap-1.5 mb-1.5">
                  <Icon className="h-3.5 w-3.5" />
                  <span className="text-xs font-semibold uppercase tracking-wide">{label}</span>
                </div>
                <p className="text-sm text-foreground/80 leading-relaxed">{data.message}</p>
              </div>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
