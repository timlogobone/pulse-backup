import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Brain, Loader2, AlertCircle, CheckCircle2, ChevronDown } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import type { AdsInsightsResult } from "@/hooks/useAdsCognitive";

interface Props {
  data: AdsInsightsResult | null;
  isLoading: boolean;
  error: string | null;
  onGenerate: () => void;
  accountName: string;
  periodLabel: string;
  comparisonLabel: string | null;
}

const CATEGORY_LABELS: Record<string, string> = {
  creative_attention: "Criativo / Atenção",
  audience_segmentation: "Audiência / Segmentação",
  offer_landing: "Oferta / Landing Page",
  tracking_attribution: "Tracking / Atribuição",
  budget_structure: "Budget / Estrutura",
};

export function CognitiveAICardAds({ data, isLoading, error, onGenerate, accountName, periodLabel, comparisonLabel }: Props) {
  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Brain className="h-5 w-5 text-primary" />
            IA Cognitiva — Ads
          </CardTitle>
          <Button onClick={onGenerate} disabled={isLoading} size="sm" className="gap-2">
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Brain className="h-4 w-4" />}
            {isLoading ? "Gerando..." : "Gerar Análise"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Loja: {accountName} — Período: {periodLabel} — {comparisonLabel || "Sem comparativo"}
        </p>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="flex items-center gap-2 text-destructive text-sm p-3 bg-destructive/10 rounded-lg">
            <AlertCircle className="h-4 w-4" />
            {error}
          </div>
        )}

        {!data && !isLoading && !error && (
          <p className="text-sm text-muted-foreground text-center py-6">
            Clique em "Gerar Análise" para receber diagnóstico estratégico com IA.
          </p>
        )}

        {data && (
          <Accordion type="multiple" defaultValue={["summary", "actions", "checklist"]} className="w-full space-y-1">
            {/* Executive Summary */}
            <AccordionItem value="summary" className="border rounded-lg px-3">
              <AccordionTrigger className="text-sm py-2 hover:no-underline">📈 Resumo Executivo</AccordionTrigger>
              <AccordionContent className="text-sm space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant={data.executive_summary.situation === "Crescendo" ? "default" : data.executive_summary.situation === "Em risco" ? "destructive" : "secondary"}>
                    {data.executive_summary.situation}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{data.executive_summary.data_confidence}</span>
                </div>
                {data.executive_summary.improved && <p className="text-xs">✅ {data.executive_summary.improved}</p>}
                {data.executive_summary.worsened && <p className="text-xs">⚠️ {data.executive_summary.worsened}</p>}
                <p className="text-xs font-medium">🎯 Gargalo: {data.executive_summary.bottleneck}</p>
                <p className="text-xs">💡 {data.executive_summary.decision}</p>
              </AccordionContent>
            </AccordionItem>

            {/* Channel Diagnostic */}
            {data.channel_diagnostic && (
              <AccordionItem value="channels" className="border rounded-lg px-3">
                <AccordionTrigger className="text-sm py-2 hover:no-underline">📊 Diagnóstico por Canal</AccordionTrigger>
                <AccordionContent className="text-sm space-y-2">
                  {data.channel_diagnostic.meta && <p className="text-xs"><strong>Meta:</strong> {data.channel_diagnostic.meta}</p>}
                  {data.channel_diagnostic.google && <p className="text-xs"><strong>Google:</strong> {data.channel_diagnostic.google}</p>}
                </AccordionContent>
              </AccordionItem>
            )}

            {/* Problem Category */}
            <AccordionItem value="problem" className="border rounded-lg px-3">
              <AccordionTrigger className="text-sm py-2 hover:no-underline">🔍 Onde está o problema</AccordionTrigger>
              <AccordionContent className="text-sm space-y-2">
                <Badge variant="outline">{CATEGORY_LABELS[data.problem_category.category] || data.problem_category.category}</Badge>
                <p className="text-xs">{data.problem_category.justification}</p>
              </AccordionContent>
            </AccordionItem>

            {/* Top Actions */}
            <AccordionItem value="actions" className="border rounded-lg px-3">
              <AccordionTrigger className="text-sm py-2 hover:no-underline">🎯 Top Ações ({data.top_actions.length})</AccordionTrigger>
              <AccordionContent className="space-y-2">
                {data.top_actions.map((a, i) => (
                  <div key={i} className="p-2 rounded border border-border/50 bg-muted/10">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant={a.priority === "P0" ? "destructive" : a.priority === "P1" ? "secondary" : "outline"} className="text-[10px]">{a.priority}</Badge>
                      <span className="text-xs font-medium">{a.where}</span>
                    </div>
                    <p className="text-xs">{a.what}</p>
                    {a.why && <p className="text-xs text-muted-foreground mt-1">💡 {a.why}</p>}
                    {a.measure && <p className="text-xs text-muted-foreground">📏 {a.measure}</p>}
                  </div>
                ))}
              </AccordionContent>
            </AccordionItem>

            {/* Budget Recommendations */}
            {data.budget_recommendations?.message && (
              <AccordionItem value="budget" className="border rounded-lg px-3">
                <AccordionTrigger className="text-sm py-2 hover:no-underline">💰 Recomendações de Orçamento</AccordionTrigger>
                <AccordionContent className="text-xs whitespace-pre-line">{data.budget_recommendations.message}</AccordionContent>
              </AccordionItem>
            )}

            {/* Test Ideas */}
            {data.test_ideas && data.test_ideas.length > 0 && (
              <AccordionItem value="tests" className="border rounded-lg px-3">
                <AccordionTrigger className="text-sm py-2 hover:no-underline">🧪 Ideias de Teste ({data.test_ideas.length})</AccordionTrigger>
                <AccordionContent className="space-y-2">
                  {data.test_ideas.map((t, i) => (
                    <div key={i} className="text-xs space-y-0.5 p-2 bg-muted/10 rounded">
                      <p><strong>Hipótese:</strong> {t.hypothesis}</p>
                      <p><strong>Teste:</strong> {t.test}</p>
                      <p><strong>Métrica:</strong> {t.success_metric}</p>
                      <p><strong>Duração:</strong> {t.duration}</p>
                    </div>
                  ))}
                </AccordionContent>
              </AccordionItem>
            )}

            {/* Checklist */}
            <AccordionItem value="checklist" className="border rounded-lg px-3">
              <AccordionTrigger className="text-sm py-2 hover:no-underline">✅ Checklist</AccordionTrigger>
              <AccordionContent className="text-xs space-y-3">
                {data.checklist.next_24h?.length > 0 && (
                  <div>
                    <p className="font-medium mb-1">Próximas 24h:</p>
                    <ul className="space-y-1">
                      {data.checklist.next_24h.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="h-3 w-3 mt-0.5 text-muted-foreground flex-shrink-0" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {data.checklist.next_7d?.length > 0 && (
                  <div>
                    <p className="font-medium mb-1">Próximos 7 dias:</p>
                    <ul className="space-y-1">
                      {data.checklist.next_7d.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="h-3 w-3 mt-0.5 text-muted-foreground flex-shrink-0" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}
      </CardContent>
    </Card>
  );
}
