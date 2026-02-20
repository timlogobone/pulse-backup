import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { MetaAdsWeekly, MetaAdsKpis } from "@/hooks/useMetaAdsAnalysis";

interface Props {
  weeks: MetaAdsWeekly[];
}

const fmt = (v: number, type: "currency" | "pct" | "dec") => {
  if (type === "currency") return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (type === "pct") return `${v.toFixed(2)}%`;
  return v.toFixed(2);
};

function WeekKpiRow({ label, value, format: f }: { label: string; value: number; format: "currency" | "pct" | "dec" }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-border/30 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm font-medium tabular-nums">{fmt(value, f)}</span>
    </div>
  );
}

function generateWeekDiagnostic(current: MetaAdsKpis, prev: MetaAdsKpis | null, weekLabel: string) {
  if (!current || current.spend === 0) return null;

  const pctChange = (cur: number, prv: number) => prv > 0 ? ((cur - prv) / prv) * 100 : 0;

  // First week — no comparison
  if (!prev || prev.spend === 0) {
    if (current.roas >= 2) {
      return {
        icon: <TrendingUp className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />,
        title: `${weekLabel}: Início sólido`,
        message: `ROAS de ${current.roas.toFixed(2)} com CPM de R$ ${current.cpm.toFixed(2)}. Fundação boa para escalar.`,
        action: "Manter estrutura e monitorar frequência nos próximos dias.",
      };
    }
    return {
      icon: <Minus className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />,
      title: `${weekLabel}: Semana de referência`,
      message: `ROAS ${current.roas.toFixed(2)} | CPA R$ ${current.cpa.toFixed(2)} | CTR Link ${current.ctrLink.toFixed(2)}%.`,
      action: null,
    };
  }

  const roasChange = pctChange(current.roas, prev.roas);
  const cpmChange = pctChange(current.cpm, prev.cpm);
  const ctrChange = pctChange(current.ctrLink, prev.ctrLink);

  // Degrading performance
  if (roasChange < -15 && cpmChange > 10) {
    return {
      icon: <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />,
      title: `${weekLabel}: Alerta — ROAS caiu ${Math.abs(roasChange).toFixed(0)}% com CPM subindo`,
      message: `CPM subiu ${cpmChange.toFixed(0)}% (R$ ${prev.cpm.toFixed(2)} → R$ ${current.cpm.toFixed(2)}), indicando saturação ou aumento de concorrência. Frequência: ${current.frequency.toFixed(2)}.`,
      action: "Renovar criativos e considerar pausar os de maior frequência.",
    };
  }

  if (roasChange < -10) {
    return {
      icon: <TrendingDown className="h-4 w-4 text-orange-500 shrink-0 mt-0.5" />,
      title: `${weekLabel}: ROAS em queda de ${Math.abs(roasChange).toFixed(0)}%`,
      message: `ROAS de ${prev.roas.toFixed(2)} → ${current.roas.toFixed(2)}. ${ctrChange < -5 ? "CTR Link também caiu — possível fadiga criativa." : "CTR estável, verificar landing page e oferta."}`,
      action: ctrChange < -5 ? "Testar novos hooks e thumbnails." : "Auditar LP: tempo de carregamento e CTA.",
    };
  }

  if (roasChange > 15) {
    return {
      icon: <TrendingUp className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />,
      title: `${weekLabel}: Melhora de ${roasChange.toFixed(0)}% no ROAS`,
      message: `ROAS subiu de ${prev.roas.toFixed(2)} → ${current.roas.toFixed(2)}. ${cpmChange < 0 ? "CPM caiu, eficiência de compra melhorou." : "CPM estável, ganho veio da conversão."}`,
      action: "Escalar os criativos vencedores com +20% de budget.",
    };
  }

  return {
    icon: <Minus className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />,
    title: `${weekLabel}: Performance estável`,
    message: `ROAS ${current.roas.toFixed(2)} (Δ ${roasChange > 0 ? "+" : ""}${roasChange.toFixed(0)}%) | CPA R$ ${current.cpa.toFixed(2)} | Freq ${current.frequency.toFixed(2)}.`,
    action: null,
  };
}

export function AdsWeeklyAccordion({ weeks }: Props) {
  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Semana a Semana</CardTitle>
      </CardHeader>
      <CardContent>
        <Accordion type="single" collapsible defaultValue="W1" className="w-full">
          {weeks.map((w, i) => {
            const k = w.kpis;
            const hasData = k.spend > 0;
            return (
              <AccordionItem key={w.label} value={w.label}>
                <AccordionTrigger className="text-sm py-3 hover:no-underline">
                  <div className="flex items-center gap-3 w-full">
                    <Badge variant="outline" className="text-xs">{w.label}</Badge>
                    <span className="text-muted-foreground text-xs">Dias {w.startDay}–{w.endDay}</span>
                    {hasData && (
                      <div className="ml-auto flex items-center gap-4 text-xs text-muted-foreground mr-4">
                        <span>Spend: {fmt(k.spend, "currency")}</span>
                        <span>ROAS: {fmt(k.roas, "dec")}</span>
                        <span>CPA: {fmt(k.cpa, "currency")}</span>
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
                          <WeekKpiRow label="Receita" value={k.revenue} format="currency" />
                        </div>
                        <div>
                          <WeekKpiRow label="ROAS" value={k.roas} format="dec" />
                          <WeekKpiRow label="CPA" value={k.cpa} format="currency" />
                        </div>
                        <div>
                          <WeekKpiRow label="CPM" value={k.cpm} format="currency" />
                          <WeekKpiRow label="CTR Link" value={k.ctrLink} format="pct" />
                        </div>
                        <div>
                          <WeekKpiRow label="ThumbStop" value={k.thumbStopRatio} format="pct" />
                          <WeekKpiRow label="Hook/Connect" value={k.hookConnectRate} format="pct" />
                        </div>
                      </div>
                      {/* Diagnóstico IA semanal */}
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
