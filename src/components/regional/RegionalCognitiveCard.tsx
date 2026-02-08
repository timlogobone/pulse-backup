import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Brain, Sparkles, RefreshCw, ChevronDown, ChevronUp, AlertTriangle, TrendingUp, Scissors, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";

interface RegionalCognitiveCardProps {
  isLoading: boolean;
  insights: {
    summary: string[];
    risks: string[];
    opportunities: string[];
    actions: { action: string; priority: "high" | "medium" | "low" }[];
  } | null;
  onGenerate: () => void;
  lastGeneratedAt?: Date;
}

export function RegionalCognitiveCard({
  isLoading,
  insights,
  onGenerate,
  lastGeneratedAt,
}: RegionalCognitiveCardProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  const getPriorityColor = (priority: "high" | "medium" | "low") => {
    switch (priority) {
      case "high":
        return "bg-red-500/20 text-red-400 border-red-500/30";
      case "medium":
        return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
      case "low":
        return "bg-blue-500/20 text-blue-400 border-blue-500/30";
    }
  };

  return (
    <Card className="bg-gradient-to-br from-purple-500/5 to-blue-500/5 border-purple-500/20">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-purple-500/20">
              <Brain className="h-4 w-4 text-purple-400" />
            </div>
            <span>Diagnóstico Regional — IA Cognitiva</span>
          </CardTitle>
          <div className="flex items-center gap-2">
            {lastGeneratedAt && (
              <span className="text-xs text-muted-foreground">
                Gerado em {lastGeneratedAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={onGenerate}
              disabled={isLoading}
              className="gap-2"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Analisando...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {insights ? "Atualizar" : "Gerar Análise"}
                </>
              )}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setIsExpanded(!isExpanded)}
            >
              {isExpanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </CardHeader>

      {isExpanded && (
        <CardContent className="pt-0">
          {isLoading && !insights && (
            <div className="space-y-3">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-5/6" />
              <div className="grid grid-cols-2 gap-4 mt-4">
                <Skeleton className="h-20" />
                <Skeleton className="h-20" />
              </div>
            </div>
          )}

          {!insights && !isLoading && (
            <div className="text-center py-6 text-muted-foreground">
              <Brain className="h-10 w-10 mx-auto mb-3 opacity-50" />
              <p className="text-sm">
                Clique em "Gerar Análise" para receber diagnóstico e recomendações
              </p>
              <p className="text-xs mt-1 opacity-70">
                A IA irá analisar os dados regionais e sugerir ações de otimização
              </p>
            </div>
          )}

          {insights && (
            <div className="space-y-4">
              {/* Summary bullets */}
              {insights.summary.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium flex items-center gap-2">
                    <Target className="h-4 w-4 text-primary" />
                    Resumo
                  </h4>
                  <ul className="space-y-1.5 text-sm text-muted-foreground">
                    {insights.summary.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-primary mt-1">•</span>
                        <div className="prose prose-sm prose-invert max-w-none">
                          <ReactMarkdown>{item}</ReactMarkdown>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Two columns: Risks and Opportunities */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Risks */}
                {insights.risks.length > 0 && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                    <h4 className="text-sm font-medium flex items-center gap-2 text-red-400 mb-2">
                      <AlertTriangle className="h-4 w-4" />
                      Riscos Identificados
                    </h4>
                    <ul className="space-y-1.5 text-sm">
                      {insights.risks.map((risk, i) => (
                        <li key={i} className="flex items-start gap-2 text-muted-foreground">
                          <Scissors className="h-3.5 w-3.5 mt-0.5 text-red-400 shrink-0" />
                          <span>{risk}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Opportunities */}
                {insights.opportunities.length > 0 && (
                  <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                    <h4 className="text-sm font-medium flex items-center gap-2 text-emerald-400 mb-2">
                      <TrendingUp className="h-4 w-4" />
                      Oportunidades
                    </h4>
                    <ul className="space-y-1.5 text-sm">
                      {insights.opportunities.map((opp, i) => (
                        <li key={i} className="flex items-start gap-2 text-muted-foreground">
                          <Sparkles className="h-3.5 w-3.5 mt-0.5 text-emerald-400 shrink-0" />
                          <span>{opp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Actions */}
              {insights.actions.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Ações Sugeridas</h4>
                  <div className="flex flex-wrap gap-2">
                    {insights.actions.map((item, i) => (
                      <Badge
                        key={i}
                        variant="outline"
                        className={cn("text-xs", getPriorityColor(item.priority))}
                      >
                        {item.action}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
