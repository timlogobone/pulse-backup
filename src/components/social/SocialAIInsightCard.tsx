import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { Lightbulb, Sparkles, Loader2, ChevronDown, ChevronUp, AlertCircle } from "lucide-react";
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
  const formattedMonth = String(month).padStart(2, "0");

  return (
    <Card className="glass-card overflow-hidden">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <CardHeader className="pb-2 pt-4 px-5 cursor-pointer hover:bg-muted/30 transition-colors">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-medium flex items-center gap-2 text-foreground/90">
                <Lightbulb className="h-4 w-4 text-primary" />
                Insight da I.A
                <span className="text-foreground/40 font-normal">—</span>
                <span className="text-foreground/60 font-normal">Leitura do Funil — {formattedMonth}/{year}</span>
              </CardTitle>
              {isOpen ? (
                <ChevronUp className="h-4 w-4 text-foreground/40" />
              ) : (
                <ChevronDown className="h-4 w-4 text-foreground/40" />
              )}
            </div>
          </CardHeader>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <CardContent className="px-5 pb-5">
            {!hasData ? (
              <div className="py-6 text-center">
                <p className="text-sm text-foreground/50">
                  Preencha os dados do mês para gerar insights estratégicos
                </p>
              </div>
            ) : insights ? (
              <div className="space-y-4">
                {/* Monthly Reading */}
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                    Leitura do Mês
                  </h4>
                  <p className="text-sm text-foreground/80 leading-relaxed pl-3 border-l-2 border-primary/30">
                    {insights.monthlyReading}
                  </p>
                </div>

                {/* Bottleneck Insight */}
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    Análise do Gargalo
                  </h4>
                  <p className="text-sm text-foreground/80 leading-relaxed pl-3 border-l-2 border-amber-500/30">
                    {insights.bottleneckInsight}
                  </p>
                </div>

                {/* Next Month Focus */}
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold text-foreground/70 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Foco do Próximo Mês
                  </h4>
                  <p className="text-sm text-foreground/80 leading-relaxed pl-3 border-l-2 border-emerald-500/30">
                    {insights.nextMonthFocus}
                  </p>
                </div>

                {/* Regenerate button */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onGenerateInsights}
                  disabled={isLoading}
                  className="mt-2 h-8 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                  Regenerar Insights
                </Button>
              </div>
            ) : error ? (
              <div className="py-4 flex flex-col items-center gap-3">
                <div className="flex items-center gap-2 text-destructive">
                  <AlertCircle className="h-4 w-4" />
                  <p className="text-sm">{error}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onGenerateInsights}
                  className="h-8 text-xs"
                >
                  Tentar Novamente
                </Button>
              </div>
            ) : (
              <div className="py-6 flex flex-col items-center gap-3">
                {isLoading ? (
                  <>
                    <Loader2 className="h-6 w-6 text-primary animate-spin" />
                    <p className="text-sm text-foreground/60">Analisando dados do funil...</p>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-foreground/50 text-center max-w-md">
                      Clique no botão abaixo para gerar uma análise estratégica do seu funil de Instagram.
                    </p>
                    <Button
                      onClick={onGenerateInsights}
                      size="sm"
                      className="h-9 px-4"
                    >
                      <Sparkles className="h-4 w-4 mr-2" />
                      Gerar Insights com I.A.
                    </Button>
                  </>
                )}
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
