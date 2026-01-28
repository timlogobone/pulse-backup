import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Brain, ChevronDown, ChevronUp, AlertTriangle, Target, FileText, RefreshCw } from "lucide-react";
import { SocialInsights } from "@/hooks/useSocialInsights";

interface SocialAIInsightCardProps {
  month: number;
  year: number;
  hasData: boolean;
  insights: SocialInsights | null;
  isLoading: boolean;
  error: string | null;
  onGenerateInsights: () => void;
}

const MONTHS = [
  "", "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

export function SocialAIInsightCard({
  month,
  year,
  hasData,
  insights,
  isLoading,
  error,
  onGenerateInsights,
}: SocialAIInsightCardProps) {
  const [isOpen, setIsOpen] = React.useState(true);
  const monthName = MONTHS[month] || `Mês ${month}`;

  const getSeverityStyles = (severity?: string) => {
    switch (severity) {
      case "high":
        return "border-red-500/50 bg-red-500/5";
      case "medium":
        return "border-amber-500/50 bg-amber-500/5";
      default:
        return "border-green-500/50 bg-green-500/5";
    }
  };

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card className={`glass-card transition-colors ${insights ? getSeverityStyles(insights.severity) : ""}`}>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-semibold flex items-center gap-2">
                <Brain className="h-5 w-5 text-primary" />
                Insight da I.A. — Leitura do Funil ({monthName}/{year})
              </CardTitle>
              {isOpen ? (
                <ChevronUp className="h-5 w-5 text-foreground/50" />
              ) : (
                <ChevronDown className="h-5 w-5 text-foreground/50" />
              )}
            </div>
          </CardHeader>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <CardContent className="pt-0">
            {!hasData ? (
              <div className="text-center py-6">
                <p className="text-foreground/60 italic">
                  Preencha os dados do mês para gerar insights estratégicos.
                </p>
              </div>
            ) : isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-5/6" />
              </div>
            ) : error ? (
              <div className="text-center py-4 space-y-3">
                <p className="text-red-500 text-sm">{error}</p>
                <Button variant="outline" size="sm" onClick={onGenerateInsights}>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Tentar novamente
                </Button>
              </div>
            ) : insights ? (
              <div className="space-y-4">
                {/* Monthly Reading */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground/80">
                    <FileText className="h-4 w-4" />
                    Leitura do mês
                  </div>
                  <p className="text-foreground/90 leading-relaxed">
                    {insights.monthlyReading}
                  </p>
                </div>

                {/* Bottleneck */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-amber-500">
                    <AlertTriangle className="h-4 w-4" />
                    Gargalo identificado
                  </div>
                  <p className="text-foreground/90 leading-relaxed">
                    {insights.bottleneckInsight}
                  </p>
                </div>

                {/* Next Month Focus */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-primary">
                    <Target className="h-4 w-4" />
                    Foco do próximo mês
                  </div>
                  <p className="text-foreground/90 leading-relaxed">
                    {insights.nextMonthFocus}
                  </p>
                </div>
              </div>
            ) : (
              <div className="text-center py-4">
                <Button onClick={onGenerateInsights} variant="outline">
                  <Brain className="h-4 w-4 mr-2" />
                  Gerar Insights com I.A.
                </Button>
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
