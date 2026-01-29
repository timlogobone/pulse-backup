import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sparkles, AlertTriangle, Lightbulb, TrendingUp, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

interface Insight {
  type: "destaque" | "atencao" | "oportunidade" | "melhoria";
  title: string;
  description: string;
  metric_value?: string;
  metric_comparison?: string;
  recommendation?: string;
  creative_id?: string | null;
}

interface CreativeRadarAIInsightsProps {
  insights: Insight[];
  isLoading?: boolean;
}

const insightConfig = {
  destaque: {
    icon: Sparkles,
    color: "text-green-400",
    bgColor: "bg-green-400/10",
    borderColor: "border-green-400/30",
    label: "Destaque",
  },
  atencao: {
    icon: AlertTriangle,
    color: "text-amber-400",
    bgColor: "bg-amber-400/10",
    borderColor: "border-amber-400/30",
    label: "Atenção",
  },
  oportunidade: {
    icon: Lightbulb,
    color: "text-blue-400",
    bgColor: "bg-blue-400/10",
    borderColor: "border-blue-400/30",
    label: "Oportunidade",
  },
  melhoria: {
    icon: TrendingUp,
    color: "text-purple-400",
    bgColor: "bg-purple-400/10",
    borderColor: "border-purple-400/30",
    label: "Melhoria",
  },
};

function InsightCard({ insight }: { insight: Insight }) {
  const config = insightConfig[insight.type];
  const Icon = config.icon;

  return (
    <Card className={cn("border", config.borderColor, config.bgColor)}>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className={cn("p-2 rounded-lg", config.bgColor)}>
            <Icon className={cn("h-5 w-5", config.color)} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="outline" className={cn("text-xs", config.color)}>
                {config.label}
              </Badge>
              {insight.metric_value && (
                <span className="text-sm font-medium tabular-nums">
                  {insight.metric_value}
                </span>
              )}
              {insight.metric_comparison && (
                <span className="text-xs text-muted-foreground">
                  {insight.metric_comparison}
                </span>
              )}
            </div>
            <h4 className="font-medium text-sm mb-1">{insight.title}</h4>
            <p className="text-sm text-muted-foreground">{insight.description}</p>
            {insight.recommendation && (
              <div className="flex items-start gap-2 mt-2 pt-2 border-t border-border/50">
                <Zap className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                <p className="text-sm text-foreground/80">{insight.recommendation}</p>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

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

export function CreativeRadarAIInsights({ insights, isLoading }: CreativeRadarAIInsightsProps) {
  if (isLoading) {
    return (
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-5 w-5 text-primary" />
            Insights da IA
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

  if (!insights || insights.length === 0) {
    return (
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-5 w-5 text-primary" />
            Insights da IA
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-8">
            Sincronize dados de criativos para gerar insights automáticos.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-5 w-5 text-primary" />
          Insights da IA
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Análises e recomendações baseadas na performance dos criativos
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {insights.map((insight, index) => (
          <InsightCard key={index} insight={insight} />
        ))}
      </CardContent>
    </Card>
  );
}
