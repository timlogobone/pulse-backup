import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import type { MetaAdsWeekly } from "@/hooks/useMetaAdsAnalysis";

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
