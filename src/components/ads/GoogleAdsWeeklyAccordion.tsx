import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { GoogleAdsWeekly, GoogleAdsKpis } from "@/hooks/useGoogleAdsAnalysis";

interface Props {
  weeks: GoogleAdsWeekly[];
}

const fmt = (v: number, type: "currency" | "pct" | "dec" | "int") => {
  if (type === "currency") return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (type === "pct") return `${v.toFixed(2)}%`;
  if (type === "int") return v.toLocaleString("pt-BR");
  return v.toFixed(2);
};

function WeekKpiRow({ label, value, format: f }: { label: string; value: number; format: "currency" | "pct" | "dec" | "int" }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-border/30 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm font-medium tabular-nums">{fmt(value, f)}</span>
    </div>
  );
}

function generateWeekDiagnostic(current: GoogleAdsKpis, prev: GoogleAdsKpis | null, weekLabel: string) {
  if (!current || current.spend === 0) return null;

  const pctChange = (cur: number, prv: number) => prv > 0 ? ((cur - prv) / prv) * 100 : 0;

  // First week — no comparison
  if (!prev || prev.spend === 0) {
    if (current.conversions > 0 && current.cpa > 0) {
      return {
        icon: <TrendingUp className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />,
        title: `${weekLabel}: Início com conversões`,
        message: `CPA de R$ ${current.cpa.toFixed(2)} com ${current.conversions} conversões e CTR de ${current.ctr.toFixed(2)}%.`,
        action: "Monitorar CPA e volume de conversões nos próximos dias.",
      };
    }
    return {
      icon: <Minus className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />,
      title: `${weekLabel}: Semana de referência`,
      message: `Spend R$ ${current.spend.toFixed(2)} | CPA R$ ${current.cpa.toFixed(2)} | CTR ${current.ctr.toFixed(2)}% | ${current.conversions} conv.`,
      action: null,
    };
  }

  const cpaChange = pctChange(current.cpa, prev.cpa);
  const ctrChange = pctChange(current.ctr, prev.ctr);
  const convChange = pctChange(current.conversions, prev.conversions);

  // CPA rising + conversions dropping = bad
  if (cpaChange > 20 && convChange < -10) {
    return {
      icon: <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />,
      title: `${weekLabel}: Alerta — CPA subiu ${cpaChange.toFixed(0)}% com queda de conversões`,
      message: `CPA de R$ ${prev.cpa.toFixed(2)} → R$ ${current.cpa.toFixed(2)}, conversões caíram ${Math.abs(convChange).toFixed(0)}%. CTR ${current.ctr.toFixed(2)}%.`,
      action: "Revisar termos de busca, ajustar lances e verificar qualidade dos anúncios.",
    };
  }

  // CPA rising moderately
  if (cpaChange > 15) {
    return {
      icon: <TrendingDown className="h-4 w-4 text-orange-500 shrink-0 mt-0.5" />,
      title: `${weekLabel}: CPA em alta de ${cpaChange.toFixed(0)}%`,
      message: `CPA de R$ ${prev.cpa.toFixed(2)} → R$ ${current.cpa.toFixed(2)}. ${ctrChange < -5 ? "CTR também caiu — possível queda de relevância." : "CTR estável, verificar página de destino."}`,
      action: ctrChange < -5 ? "Testar novos títulos e descrições nos anúncios." : "Auditar LP e experiência pós-clique.",
    };
  }

  // CPA dropping = good
  if (cpaChange < -15 && current.conversions > 0) {
    return {
      icon: <TrendingUp className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />,
      title: `${weekLabel}: CPA caiu ${Math.abs(cpaChange).toFixed(0)}% — Eficiência subiu`,
      message: `CPA de R$ ${prev.cpa.toFixed(2)} → R$ ${current.cpa.toFixed(2)} com ${current.conversions} conversões. ${ctrChange > 0 ? "CTR melhorou também." : "CTR estável."}`,
      action: "Considerar escalar orçamento nos grupos com melhor CPA.",
    };
  }

  // Zero conversions this week but had spend
  if (current.conversions === 0 && current.spend > 0) {
    return {
      icon: <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />,
      title: `${weekLabel}: Sem conversões com R$ ${current.spend.toFixed(2)} investidos`,
      message: `${current.clicks} cliques mas nenhuma conversão. CPC R$ ${current.cpc.toFixed(2)}, CTR ${current.ctr.toFixed(2)}%.`,
      action: "Verificar rastreamento de conversões e qualidade do tráfego.",
    };
  }

  return {
    icon: <Minus className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />,
    title: `${weekLabel}: Performance estável`,
    message: `CPA R$ ${current.cpa.toFixed(2)} (Δ ${cpaChange > 0 ? "+" : ""}${cpaChange.toFixed(0)}%) | ${current.conversions} conv. | CTR ${current.ctr.toFixed(2)}%.`,
    action: null,
  };
}

export function GoogleAdsWeeklyAccordion({ weeks }: Props) {
  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Semana a Semana</CardTitle>
      </CardHeader>
      <CardContent>
        <Accordion type="single" collapsible defaultValue={weeks[0]?.label} className="w-full">
          {weeks.map((w, i) => {
            const k = w.kpis;
            const hasData = k.spend > 0;
            return (
              <AccordionItem key={w.label} value={w.label}>
                <AccordionTrigger className="text-sm py-3 hover:no-underline">
                  <div className="flex items-center gap-3 w-full">
                    <Badge variant="outline" className="text-xs">{w.label}</Badge>
                    <span className="text-muted-foreground text-xs">{w.dateRange}</span>
                    {hasData && (
                      <div className="ml-auto flex items-center gap-4 text-xs text-muted-foreground mr-4">
                        <span>Spend: {fmt(k.spend, "currency")}</span>
                        <span>CPA: {fmt(k.cpa, "currency")}</span>
                        <span>Conv: {k.conversions}</span>
                      </div>
                    )}
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  {hasData ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div>
                          <WeekKpiRow label="Investimento" value={k.spend} format="currency" />
                          <WeekKpiRow label="Conversões" value={k.conversions} format="int" />
                        </div>
                        <div>
                          <WeekKpiRow label="CPA" value={k.cpa} format="currency" />
                          <WeekKpiRow label="CPC" value={k.cpc} format="currency" />
                        </div>
                        <div>
                          <WeekKpiRow label="CTR" value={k.ctr} format="pct" />
                          <WeekKpiRow label="Cliques" value={k.clicks} format="int" />
                        </div>
                        <div>
                          <WeekKpiRow label="Impressões" value={k.impressions} format="int" />
                        </div>
                      </div>
                      {(() => {
                        const prevWeek = i > 0 ? weeks[i - 1] : null;
                        const diag = generateWeekDiagnostic(k, prevWeek?.kpis ?? null, w.label);
                        return diag ? (
                          <div className="bg-muted/40 rounded-lg p-3 border border-border/30">
                            <div className="flex items-start gap-2">
                              {diag.icon}
                              <div className="space-y-1">
                                <p className="text-xs font-medium">{diag.title}</p>
                                <p className="text-xs text-muted-foreground">{diag.message}</p>
                                {diag.action && (
                                  <p className="text-xs font-medium text-primary">→ {diag.action}</p>
                                )}
                              </div>
                            </div>
                          </div>
                        ) : null;
                      })()}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground py-4">Sem dados para esta semana</p>
                  )}
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </CardContent>
    </Card>
  );
}
