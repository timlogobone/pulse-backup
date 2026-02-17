import React, { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  RefreshCw, Brain, AlertTriangle, Target, Clock, Sun,
  CheckSquare, GitBranch, Shield, ChevronDown, ChevronUp,
  ListChecks, Crosshair,
} from "lucide-react";
import {
  useDailyAIInsights,
  DailyAIInsight,
  DailyAIInsightsResponse,
  UseDailyAIInsightsInput,
} from "@/hooks/useDailyAIInsights";
import { MONTHS_PT } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

interface MorningBriefingProps extends Omit<UseDailyAIInsightsInput, ""> {
  // All fields come from UseDailyAIInsightsInput
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

const severityStyles = {
  low: "border-emerald-500/30 bg-emerald-500/5 text-emerald-400",
  medium: "border-amber-500/30 bg-amber-500/5 text-amber-400",
  high: "border-red-500/30 bg-red-500/5 text-red-400",
};

const confidenceStyles = {
  alta: "text-emerald-400",
  media: "text-amber-400",
  baixa: "text-red-400",
};

function InsightSection({ icon: Icon, label, data, defaultOpen = false }: {
  icon: React.ElementType;
  label: string;
  data: DailyAIInsight;
  defaultOpen?: boolean;
}) {
  return (
    <div className={cn("p-3 rounded-lg border transition-colors", severityStyles[data.severity])}>
      <div className="flex items-center gap-1.5 mb-1.5">
        <Icon className="h-3.5 w-3.5" />
        <span className="text-xs font-semibold uppercase tracking-wide">{label}</span>
      </div>
      <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-line">{data.message}</p>
    </div>
  );
}

export function MorningBriefing(props: MorningBriefingProps) {
  const {
    year, month, currentDay, daysInMonth,
    mtdTotals, plannedData, weeklyMetrics,
    accountName,
  } = props;

  const [expanded, setExpanded] = useState(false);

  const {
    data: aiInsights,
    isLoading,
    isFetching,
    refetch,
    isError,
    dataUpdatedAt,
  } = useDailyAIInsights(props);

  const hasData = mtdTotals.revenue > 0 || mtdTotals.spend > 0 || mtdTotals.sessions > 0;

  const timestampLabel = dataUpdatedAt
    ? formatDistanceToNow(new Date(dataUpdatedAt), { addSuffix: true, locale: ptBR })
    : null;

  if (!hasData) return null;

  const greeting = getGreeting();
  const insights = aiInsights;

  // Backward compat: use risks/actions or fallback to risk/priority
  const risksData = insights?.risks || insights?.risk;
  const actionsData = insights?.actions || insights?.priority;
  const hasExpandedContent = insights?.checklist?.items?.length || insights?.decision?.title;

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
                {insights?.confidence && (
                  <> · Confiança: <span className={confidenceStyles[insights.confidence.level]}>{insights.confidence.level}</span></>
                )}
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

        {/* Loading State */}
        {(isLoading || isFetching) && !insights ? (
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
          <div className="space-y-3">
            {/* Row 1: Diagnosis + Risks + Actions (always visible) */}
            <div className="grid gap-3 md:grid-cols-3">
              {insights.diagnosis && (
                <InsightSection icon={Brain} label="Diagnóstico" data={insights.diagnosis} />
              )}
              {risksData && (
                <InsightSection icon={AlertTriangle} label="Riscos" data={risksData} />
              )}
              {actionsData && (
                <InsightSection icon={Target} label="Ações" data={actionsData} />
              )}
            </div>

            {/* Expand button */}
            {hasExpandedContent && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setExpanded(!expanded)}
                className="h-6 gap-1 text-xs text-muted-foreground w-full"
              >
                {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                {expanded ? "Recolher detalhes" : "Ver checklist, decisão e mais"}
              </Button>
            )}

            {/* Expanded content */}
            {expanded && (
              <div className="space-y-3 animate-in slide-in-from-top-2 duration-200">
                {/* Checklist */}
                {insights.checklist?.items?.length > 0 && (
                  <div className="p-3 rounded-lg border border-border/50 bg-muted/10">
                    <div className="flex items-center gap-1.5 mb-2">
                      <ListChecks className="h-3.5 w-3.5 text-primary" />
                      <span className="text-xs font-semibold uppercase tracking-wide text-primary">
                        Checklist do Dia
                      </span>
                    </div>
                    <div className="grid gap-1 md:grid-cols-2">
                      {insights.checklist.items.map((item, i) => (
                        <label key={i} className="flex items-start gap-2 text-sm text-foreground/80 cursor-pointer hover:text-foreground transition-colors">
                          <input type="checkbox" className="mt-1 rounded border-border" />
                          <span>{item}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {/* Decision with Trade-off */}
                {insights.decision?.title && (
                  <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/5">
                    <div className="flex items-center gap-1.5 mb-2">
                      <Crosshair className="h-3.5 w-3.5 text-amber-400" />
                      <span className="text-xs font-semibold uppercase tracking-wide text-amber-400">
                        Decisão Sugerida
                      </span>
                    </div>
                    <p className="text-sm font-medium text-foreground mb-2">{insights.decision.title}</p>
                    <div className="grid gap-2 md:grid-cols-2 mb-2">
                      <div className="p-2 rounded bg-muted/20 border border-border/30">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase">Opção A</span>
                        <p className="text-xs text-foreground/80 mt-0.5">{insights.decision.option_a}</p>
                      </div>
                      <div className="p-2 rounded bg-muted/20 border border-border/30">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase">Opção B</span>
                        <p className="text-xs text-foreground/80 mt-0.5">{insights.decision.option_b}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <Shield className="h-3 w-3 text-amber-400 mt-0.5 shrink-0" />
                      <p className="text-xs text-foreground/80">
                        <strong>Recomendação:</strong> {insights.decision.recommendation}
                      </p>
                    </div>
                    {insights.decision.safety_rule && (
                      <p className="text-[10px] text-muted-foreground mt-1 ml-4.5">
                        ⚠️ {insights.decision.safety_rule}
                      </p>
                    )}
                  </div>
                )}

                {/* Confidence detail */}
                {insights.confidence?.reason && (
                  <p className="text-[10px] text-muted-foreground text-center">
                    Confiança {insights.confidence.level}: {insights.confidence.reason}
                  </p>
                )}
              </div>
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
