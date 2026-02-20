import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { MetaAdsWeekly } from "@/hooks/useMetaAdsAnalysis";
import type { GoogleAdsWeekly } from "@/hooks/useGoogleAdsAnalysis";

interface UnifiedWeek {
  label: string;
  dateRange: string;
  metaSpend: number;
  googleSpend: number;
  totalSpend: number;
  metaRoas: number;
  metaCpa: number;
  googleCpa: number;
  metaConversions: number;
  googleConversions: number;
  totalConversions: number;
  blendedCpa: number;
}

interface Props {
  metaWeeks: MetaAdsWeekly[];
  googleWeeks: GoogleAdsWeekly[];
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

function buildUnifiedWeeks(metaWeeks: MetaAdsWeekly[], googleWeeks: GoogleAdsWeekly[]): UnifiedWeek[] {
  const maxLen = Math.max(metaWeeks.length, googleWeeks.length);
  const result: UnifiedWeek[] = [];

  for (let i = 0; i < maxLen; i++) {
    const m = metaWeeks[i];
    const g = googleWeeks[i];
    const label = m?.label || g?.label || `Sem ${i + 1}`;
    const dateRange = m?.dateRange || g?.dateRange || "";
    const metaSpend = m?.kpis.spend || 0;
    const googleSpend = g?.kpis.spend || 0;
    const totalSpend = metaSpend + googleSpend;
    const metaConv = m?.kpis.purchases || 0;
    const googleConv = g?.kpis.conversions || 0;
    const totalConv = metaConv + googleConv;

    result.push({
      label,
      dateRange,
      metaSpend,
      googleSpend,
      totalSpend,
      metaRoas: m?.kpis.roas || 0,
      metaCpa: m?.kpis.cpa || 0,
      googleCpa: g?.kpis.cpa || 0,
      metaConversions: metaConv,
      googleConversions: googleConv,
      totalConversions: totalConv,
      blendedCpa: totalConv > 0 ? totalSpend / totalConv : 0,
    });
  }

  return result;
}

function generateDiagnostic(current: UnifiedWeek, prev: UnifiedWeek | null, weekLabel: string) {
  if (current.totalSpend === 0) return null;

  const pctChange = (cur: number, prv: number) => prv > 0 ? ((cur - prv) / prv) * 100 : 0;

  if (!prev || prev.totalSpend === 0) {
    return {
      icon: <Minus className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />,
      title: `${weekLabel}: Semana de referência`,
      message: `Total R$ ${current.totalSpend.toFixed(2)} (Meta ${((current.metaSpend / current.totalSpend) * 100).toFixed(0)}% / Google ${((current.googleSpend / current.totalSpend) * 100).toFixed(0)}%) | CPA Blended R$ ${current.blendedCpa.toFixed(2)} | ${current.totalConversions} conv.`,
      action: null,
    };
  }

  const cpaChange = pctChange(current.blendedCpa, prev.blendedCpa);
  const convChange = pctChange(current.totalConversions, prev.totalConversions);

  if (cpaChange > 20 && convChange < -10) {
    // Identify which channel degraded
    const metaCpaChg = pctChange(current.metaCpa, prev.metaCpa);
    const googleCpaChg = pctChange(current.googleCpa, prev.googleCpa);
    const worstChannel = metaCpaChg > googleCpaChg ? "Meta" : "Google";
    return {
      icon: <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />,
      title: `${weekLabel}: CPA Blended subiu ${cpaChange.toFixed(0)}%`,
      message: `CPA de R$ ${prev.blendedCpa.toFixed(2)} → R$ ${current.blendedCpa.toFixed(2)}. Principal impacto vindo do ${worstChannel}.`,
      action: `Revisar campanhas do ${worstChannel} e considerar realocar orçamento.`,
    };
  }

  if (cpaChange < -15 && current.totalConversions > 0) {
    return {
      icon: <TrendingUp className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />,
      title: `${weekLabel}: CPA Blended caiu ${Math.abs(cpaChange).toFixed(0)}%`,
      message: `CPA R$ ${prev.blendedCpa.toFixed(2)} → R$ ${current.blendedCpa.toFixed(2)} com ${current.totalConversions} conversões totais.`,
      action: "Escalar os canais com melhor eficiência.",
    };
  }

  if (current.totalConversions === 0 && current.totalSpend > 0) {
    return {
      icon: <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />,
      title: `${weekLabel}: Sem conversões com R$ ${current.totalSpend.toFixed(2)} investidos`,
      message: `Nenhuma conversão registrada em ambos os canais.`,
      action: "Verificar rastreamento e qualidade do tráfego em ambas as plataformas.",
    };
  }

  return {
    icon: <Minus className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />,
    title: `${weekLabel}: Performance estável`,
    message: `CPA Blended R$ ${current.blendedCpa.toFixed(2)} (Δ ${cpaChange > 0 ? "+" : ""}${cpaChange.toFixed(0)}%) | ${current.totalConversions} conv. totais.`,
    action: null,
  };
}

export function UnifiedWeeklyAccordion({ metaWeeks, googleWeeks }: Props) {
  const weeks = buildUnifiedWeeks(metaWeeks, googleWeeks);

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Semana a Semana — Visão Unificada</CardTitle>
      </CardHeader>
      <CardContent>
        <Accordion type="single" collapsible defaultValue={weeks[0]?.label} className="w-full">
          {weeks.map((w, i) => {
            const hasData = w.totalSpend > 0;
            return (
              <AccordionItem key={w.label} value={w.label}>
                <AccordionTrigger className="text-sm py-3 hover:no-underline">
                  <div className="flex items-center gap-3 w-full">
                    <Badge variant="outline" className="text-xs">{w.label}</Badge>
                    <span className="text-muted-foreground text-xs">{w.dateRange}</span>
                    {hasData && (
                      <div className="ml-auto flex items-center gap-4 text-xs text-muted-foreground mr-4">
                        <span>Total: {fmt(w.totalSpend, "currency")}</span>
                        <span>CPA: {fmt(w.blendedCpa, "currency")}</span>
                        <span>Conv: {w.totalConversions}</span>
                      </div>
                    )}
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  {hasData ? (
                    <div className="space-y-4">
                      {/* Cross-channel breakdown */}
                      <div className="grid grid-cols-2 gap-4">
                        {/* Meta column */}
                        <div className="space-y-0">
                          <p className="text-xs font-medium text-muted-foreground mb-1">Meta Ads</p>
                          <WeekKpiRow label="Investimento" value={w.metaSpend} format="currency" />
                          <WeekKpiRow label="Conversões" value={w.metaConversions} format="int" />
                          <WeekKpiRow label="CPA" value={w.metaCpa} format="currency" />
                          <WeekKpiRow label="ROAS" value={w.metaRoas} format="dec" />
                        </div>
                        {/* Google column */}
                        <div className="space-y-0">
                          <p className="text-xs font-medium text-muted-foreground mb-1">Google Ads</p>
                          <WeekKpiRow label="Investimento" value={w.googleSpend} format="currency" />
                          <WeekKpiRow label="Conversões" value={w.googleConversions} format="int" />
                          <WeekKpiRow label="CPA" value={w.googleCpa} format="currency" />
                        </div>
                      </div>
                      {/* Blended row */}
                      <div className="bg-muted/20 rounded-lg p-2">
                        <div className="grid grid-cols-3 gap-4">
                          <WeekKpiRow label="Invest. Total" value={w.totalSpend} format="currency" />
                          <WeekKpiRow label="Conv. Totais" value={w.totalConversions} format="int" />
                          <WeekKpiRow label="CPA Blended" value={w.blendedCpa} format="currency" />
                        </div>
                      </div>
                      {/* Diagnostic */}
                      {(() => {
                        const prevWeek = i > 0 ? weeks[i - 1] : null;
                        const diag = generateDiagnostic(w, prevWeek, w.label);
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
