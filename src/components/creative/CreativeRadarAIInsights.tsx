import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sparkles,
  AlertTriangle,
  Lightbulb,
  TrendingUp,
  Zap,
  Target,
  Scale,
  FlaskConical,
  Calendar,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { CreativeAIInsightsResponse, CreativeRanking, Opportunity, TestPlan } from "@/hooks/useCreativeAIInsights";

interface CreativeRadarAIInsightsProps {
  insights: CreativeAIInsightsResponse | null;
  isLoading?: boolean;
  hasGenerated?: boolean;
  onGenerate?: () => void;
  onRegenerate?: () => void;
  isRegenerating?: boolean;
}

const categoryColors: Record<string, string> = {
  "Campeão": "text-green-400 bg-green-400/10 border-green-400/30",
  "Promissor": "text-blue-400 bg-blue-400/10 border-blue-400/30",
  "Bom de Hook": "text-cyan-400 bg-cyan-400/10 border-cyan-400/30",
  "Bom de Clique": "text-amber-400 bg-amber-400/10 border-amber-400/30",
  "Fadiga": "text-orange-400 bg-orange-400/10 border-orange-400/30",
  "Desperdício": "text-red-400 bg-red-400/10 border-red-400/30",
};

const actionColors: Record<string, string> = {
  "ESCALAR": "text-green-400",
  "MANTER": "text-blue-400",
  "VARIAR": "text-amber-400",
  "REDIRECIONAR": "text-orange-400",
  "PAUSAR": "text-red-400",
};

const impactColors: Record<string, string> = {
  "alto": "text-green-400",
  "médio": "text-amber-400",
  "baixo": "text-muted-foreground",
};

function InsightSkeleton() {
  return (
    <Card className="border border-border/50">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-muted animate-pulse" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-24 bg-muted rounded animate-pulse" />
            <div className="h-4 w-full bg-muted rounded animate-pulse" />
            <div className="h-4 w-3/4 bg-muted rounded animate-pulse" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function QuickReadSection({ quickRead }: { quickRead: CreativeAIInsightsResponse["quick_read"] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      <Card className="border-green-400/30 bg-green-400/5">
        <CardContent className="p-3">
          <div className="flex items-start gap-2">
            <TrendingUp className="h-4 w-4 text-green-400 mt-0.5" />
            <div>
              <p className="text-xs font-medium text-green-400 mb-1">Indo bem</p>
              <p className="text-sm text-foreground/80">{quickRead.going_well}</p>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card className="border-amber-400/30 bg-amber-400/5">
        <CardContent className="p-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-400 mt-0.5" />
            <div>
              <p className="text-xs font-medium text-amber-400 mb-1">Travando</p>
              <p className="text-sm text-foreground/80">{quickRead.stuck}</p>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card className="border-red-400/30 bg-red-400/5">
        <CardContent className="p-3">
          <div className="flex items-start gap-2">
            <Zap className="h-4 w-4 text-red-400 mt-0.5" />
            <div>
              <p className="text-xs font-medium text-red-400 mb-1">Risco oculto</p>
              <p className="text-sm text-foreground/80">{quickRead.hidden_risk}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function DiagnosisSection({ diagnosis }: { diagnosis: CreativeAIInsightsResponse["creative_diagnosis"] }) {
  return (
    <Card className="border-border/50">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <Target className="h-4 w-4 text-primary" />
          <span className="font-medium text-sm">Diagnóstico do Mix</span>
          <Badge variant="outline" className="ml-auto">
            Gargalo: {diagnosis.bottleneck}
          </Badge>
        </div>
        <div className="space-y-2 text-sm text-foreground/80">
          <p><span className="font-medium">Formatos:</span> {diagnosis.format_patterns}</p>
          {diagnosis.template_patterns && (
            <p><span className="font-medium">Templates:</span> {diagnosis.template_patterns}</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function RankingSection({ ranking }: { ranking: CreativeRanking[] }) {
  const [isOpen, setIsOpen] = React.useState(true);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card className="border-border/50">
        <CardContent className="p-4">
          <CollapsibleTrigger className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-primary" />
              <span className="font-medium text-sm">Ranking Operacional</span>
              <Badge variant="secondary" className="ml-2">{ranking.length}</Badge>
            </div>
            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-3">
            <div className="space-y-2">
              {ranking.map((item, index) => (
                <div
                  key={item.creative_id || index}
                  className="flex items-start gap-3 p-2 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
                >
                  <Badge className={cn("text-xs shrink-0", categoryColors[item.category])}>
                    {item.category}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{item.creative_name}</p>
                    <p className="text-xs text-muted-foreground">{item.reason}</p>
                    {item.rule && (
                      <p className="text-xs text-primary/80 mt-1">📋 {item.rule}</p>
                    )}
                  </div>
                  <Badge variant="outline" className={cn("text-xs shrink-0", actionColors[item.action])}>
                    {item.action}
                  </Badge>
                </div>
              ))}
            </div>
          </CollapsibleContent>
        </CardContent>
      </Card>
    </Collapsible>
  );
}

function OpportunitiesSection({ opportunities }: { opportunities: Opportunity[] }) {
  return (
    <Card className="border-border/50">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <Lightbulb className="h-4 w-4 text-primary" />
          <span className="font-medium text-sm">Oportunidades</span>
        </div>
        <div className="space-y-2">
          {opportunities.map((item, index) => (
            <div key={index} className="flex items-start gap-2 text-sm">
              <div className="flex gap-1 shrink-0 mt-0.5">
                <Badge variant="outline" className={cn("text-[10px]", impactColors[item.impact])}>
                  ↑{item.impact}
                </Badge>
                <Badge variant="outline" className="text-[10px] text-muted-foreground">
                  ⚡{item.effort}
                </Badge>
              </div>
              <p className="text-foreground/80">{item.opportunity}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function TestPlanSection({ testPlan }: { testPlan: TestPlan[] }) {
  const [isOpen, setIsOpen] = React.useState(false);

  if (!testPlan || testPlan.length === 0) return null;

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card className="border-border/50">
        <CardContent className="p-4">
          <CollapsibleTrigger className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-primary" />
              <span className="font-medium text-sm">Plano de Testes</span>
              <Badge variant="secondary" className="ml-2">{testPlan.length}</Badge>
            </div>
            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-3">
            <div className="space-y-3">
              {testPlan.map((test, index) => (
                <div key={index} className="p-3 rounded-lg bg-muted/30 space-y-1">
                  <p className="text-sm font-medium">{test.hypothesis}</p>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium">Mudança:</span> {test.change}
                  </p>
                  <div className="flex gap-2 text-xs">
                    <Badge variant="outline">{test.lead_metric}</Badge>
                    <span className="text-muted-foreground">{test.success_criteria}</span>
                  </div>
                </div>
              ))}
            </div>
          </CollapsibleContent>
        </CardContent>
      </Card>
    </Collapsible>
  );
}

function BudgetRulesSection({ budgetRules }: { budgetRules: CreativeAIInsightsResponse["budget_rules"] }) {
  const [isOpen, setIsOpen] = React.useState(false);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card className="border-border/50">
        <CardContent className="p-4">
          <CollapsibleTrigger className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary" />
              <span className="font-medium text-sm">Regras de Orçamento e SOP</span>
            </div>
            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-3 space-y-3">
            {budgetRules.scale_rules?.length > 0 && (
              <div>
                <p className="text-xs font-medium text-green-400 mb-1">Regras de Scale</p>
                <ul className="space-y-1">
                  {budgetRules.scale_rules.map((rule, i) => (
                    <li key={i} className="text-sm text-foreground/80 flex items-start gap-2">
                      <span className="text-green-400">↑</span> {rule}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {budgetRules.pause_rules?.length > 0 && (
              <div>
                <p className="text-xs font-medium text-red-400 mb-1">Regras de Pausa</p>
                <ul className="space-y-1">
                  {budgetRules.pause_rules.map((rule, i) => (
                    <li key={i} className="text-sm text-foreground/80 flex items-start gap-2">
                      <span className="text-red-400">⏸</span> {rule}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {budgetRules.weekly_routine && (
              <div>
                <p className="text-xs font-medium text-primary mb-1">Rotina Semanal</p>
                <p className="text-sm text-foreground/80">{budgetRules.weekly_routine}</p>
              </div>
            )}
          </CollapsibleContent>
        </CardContent>
      </Card>
    </Collapsible>
  );
}

export function CreativeRadarAIInsights({
  insights,
  isLoading,
  hasGenerated,
  onGenerate,
  onRegenerate,
  isRegenerating,
}: CreativeRadarAIInsightsProps) {
  if (isLoading) {
    return (
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-5 w-5 text-primary" />
            Análise Cognitiva
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Analisando performance dos criativos...
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <InsightSkeleton />
          <InsightSkeleton />
        </CardContent>
      </Card>
    );
  }

  // Show "Generate" state if no insights yet and not generated
  if (!insights && !hasGenerated) {
    return (
      <Card className="mt-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-5 w-5 text-primary" />
                Análise Cognitiva
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Diagnóstico, ranking e plano de ação para seus criativos
              </p>
            </div>
            {onGenerate && (
              <Button
                variant="default"
                size="sm"
                onClick={onGenerate}
                className="gap-1.5"
              >
                <Zap className="h-4 w-4" />
                Gerar Análise
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 space-y-3">
            <div className="flex justify-center">
              <div className="p-3 rounded-full bg-primary/10">
                <Sparkles className="h-6 w-6 text-primary" />
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Análise de IA disponível</p>
              <p className="text-xs text-muted-foreground mt-1">
                Clique em "Gerar Análise" para receber diagnóstico completo dos seus criativos.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // No insights after generation attempt
  if (!insights) {
    return (
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-5 w-5 text-primary" />
            Análise Cognitiva
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-8">
            Sincronize dados de criativos para gerar análise automática.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mt-6">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-5 w-5 text-primary" />
              Análise Cognitiva
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Diagnóstico, ranking e plano de ação para seus criativos
            </p>
          </div>
          {onRegenerate && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onRegenerate}
              disabled={isRegenerating}
            >
              <RefreshCw className={cn("h-4 w-4 mr-2", isRegenerating && "animate-spin")} />
              Re-analisar
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Quick Read */}
        {insights.quick_read && <QuickReadSection quickRead={insights.quick_read} />}

        {/* Diagnosis */}
        {insights.creative_diagnosis && <DiagnosisSection diagnosis={insights.creative_diagnosis} />}

        {/* Ranking */}
        {insights.ranking && insights.ranking.length > 0 && (
          <RankingSection ranking={insights.ranking} />
        )}

        {/* Opportunities */}
        {insights.opportunities && insights.opportunities.length > 0 && (
          <OpportunitiesSection opportunities={insights.opportunities} />
        )}

        {/* Test Plan */}
        {insights.test_plan && <TestPlanSection testPlan={insights.test_plan} />}

        {/* Budget Rules */}
        {insights.budget_rules && <BudgetRulesSection budgetRules={insights.budget_rules} />}

        {/* Missing Data */}
        {insights.missing_data && insights.missing_data.length > 0 && (
          <div className="pt-3 border-t border-border">
            <p className="text-xs font-medium text-muted-foreground mb-2">
              Dados faltantes para análise mais precisa:
            </p>
            <ul className="text-xs text-muted-foreground space-y-1">
              {insights.missing_data.map((item, i) => (
                <li key={i}>• {item}</li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
