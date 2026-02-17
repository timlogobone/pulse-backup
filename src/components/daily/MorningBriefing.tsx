import React, { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  RefreshCw, Brain, AlertTriangle, Target, Clock, Sun,
  ListChecks, Crosshair, Shield, ChevronDown, ChevronUp,
  ListPlus, Check, Info,
} from "lucide-react";
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  useDailyAIInsights,
  DailyAIInsight,
  UseDailyAIInsightsInput,
} from "@/hooks/useDailyAIInsights";
import { useTasks } from "@/hooks/useTasks";
import { MONTHS_PT } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

interface MorningBriefingProps extends Omit<UseDailyAIInsightsInput, ""> {}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

const severityBorder = {
  low: "border-l-emerald-500",
  medium: "border-l-amber-500",
  high: "border-l-red-500",
};

const severityDot = {
  low: "bg-emerald-500",
  medium: "bg-amber-500",
  high: "bg-red-500",
};

/** Parse AI text with \n into bullet list items */
function parseMessageToBullets(message: string): string[] {
  return message
    .split("\n")
    .map((line) => line.replace(/^[-•●▸]\s*/, "").trim())
    .filter((line) => line.length > 0);
}

function InsightSection({ icon: Icon, label, data }: {
  icon: React.ElementType;
  label: string;
  data: DailyAIInsight;
}) {
  const bullets = parseMessageToBullets(data.message);

  return (
    <div className={cn(
      "p-3 rounded-lg border border-border/50 bg-card border-l-[3px] transition-colors",
      severityBorder[data.severity]
    )}>
      <div className="flex items-center gap-1.5 mb-2">
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
        <span className={cn("h-1.5 w-1.5 rounded-full ml-auto", severityDot[data.severity])} />
      </div>
      {bullets.length > 1 ? (
        <ul className="space-y-1">
          {bullets.map((bullet, i) => (
            <li key={i} className="text-sm text-foreground/80 leading-relaxed flex items-start gap-1.5">
              <span className="text-muted-foreground mt-1.5 shrink-0">•</span>
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-foreground/80 leading-relaxed">{data.message}</p>
      )}
    </div>
  );
}

function ChecklistItem({ text, onCreateTask, isCreating }: {
  text: string;
  onCreateTask: () => void;
  isCreating: boolean;
}) {
  const [sent, setSent] = useState(false);
  const [checked, setChecked] = useState(false);

  const handleCreate = () => {
    onCreateTask();
    setSent(true);
  };

  return (
    <div className="flex items-start gap-2 group">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => setChecked(e.target.checked)}
        className="mt-1 rounded border-border"
      />
      <span className={cn(
        "text-sm text-foreground/80 flex-1",
        checked && "line-through text-muted-foreground"
      )}>
        {text}
      </span>
      {sent ? (
        <Check className="h-3.5 w-3.5 text-emerald-500 mt-0.5 shrink-0" />
      ) : (
        <button
          onClick={handleCreate}
          disabled={isCreating}
          className="opacity-0 group-hover:opacity-100 transition-opacity mt-0.5 shrink-0"
          title="Criar tarefa no board"
        >
          <ListPlus className="h-3.5 w-3.5 text-muted-foreground hover:text-primary" />
        </button>
      )}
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
  const { createTask, isCreating } = useTasks();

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

  const risksData = insights?.risks || insights?.risk;
  const actionsData = insights?.actions || insights?.priority;
  const hasExpandedContent = insights?.checklist?.items?.length || insights?.decision?.title;

  const handleCreateTask = (text: string) => {
    createTask({ title: text, description: "Criada via IA Cognitiva — Controle Diário" });
  };

  return (
    <Card className="border-border/50 bg-card">
      <CardContent className="pt-5 pb-4 px-5">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-primary/10">
              <Brain className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                IA Cognitiva · {greeting}
              </h3>
              <p className="text-xs text-muted-foreground">
                {accountName ? `${accountName} · ` : ""}{MONTHS_PT[month - 1]} {year}, dia {currentDay}
                {timestampLabel && <> · <Clock className="h-3 w-3 inline" /> {timestampLabel}</>}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {insights?.confidence && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button className="p-1 rounded hover:bg-muted/50">
                      <Info className="h-3.5 w-3.5 text-muted-foreground" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="max-w-xs">
                    <p className="text-xs">
                      <strong>Confiança: {insights.confidence.level}</strong><br />
                      {insights.confidence.reason}
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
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
            {/* Row 1: Diagnosis + Risks + Actions */}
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
                {expanded ? "Recolher" : "Ver checklist e decisão do dia"}
              </Button>
            )}

            {/* Expanded content */}
            {expanded && (
              <div className="space-y-3 animate-in slide-in-from-top-2 duration-200">
                {/* Checklist with task creation */}
                {insights.checklist?.items?.length > 0 && (
                  <div className="p-3 rounded-lg border border-border/50 bg-card">
                    <div className="flex items-center gap-1.5 mb-2">
                      <ListChecks className="h-3.5 w-3.5 text-primary" />
                      <span className="text-xs font-semibold uppercase tracking-wide text-primary">
                        Checklist do Dia
                      </span>
                      <span className="text-[10px] text-muted-foreground ml-auto">
                        Hover para criar tarefa →
                      </span>
                    </div>
                    <div className="grid gap-1.5 md:grid-cols-2">
                      {insights.checklist.items.map((item, i) => (
                        <ChecklistItem
                          key={i}
                          text={item}
                          onCreateTask={() => handleCreateTask(item)}
                          isCreating={isCreating}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Decision with Trade-off */}
                {insights.decision?.title && (
                  <div className="p-3 rounded-lg border border-border/50 bg-card border-l-[3px] border-l-primary">
                    <div className="flex items-center gap-1.5 mb-2">
                      <Crosshair className="h-3.5 w-3.5 text-primary" />
                      <span className="text-xs font-semibold uppercase tracking-wide text-primary">
                        Decisão do Dia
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
                      <Shield className="h-3 w-3 text-primary mt-0.5 shrink-0" />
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
              </div>
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
