import React, { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useDailySummary, type CompareMode } from "@/hooks/useDailySummary";
import { HealthHero } from "./daily-summary/HealthHero";
import { MtdKpiGrid } from "./daily-summary/MtdKpiGrid";
import { DailySummaryHeader } from "./daily-summary/DailySummaryHeader";
import { DiagnosticBlock } from "./daily-summary/DiagnosticBlock";
import { FunnelBlock } from "./daily-summary/FunnelBlock";
import { ProductsBlock } from "./daily-summary/ProductsBlock";
import { AlertsBlock } from "./daily-summary/AlertsBlock";
import { RevenueSpendChart7d } from "./daily-summary/RevenueSpendChart7d";
import { KpiCardsBlock } from "./daily-summary/KpiCardsBlock";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Search, Filter, Package, Zap, BarChart3, TrendingUp } from "lucide-react";

export function DailySummaryTab() {
  const [compareMode, setCompareMode] = useState<CompareMode>("d7");
  const { data, isLoading } = useDailySummary(compareMode);

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="bg-card/50">
            <CardContent className="p-4">
              <Skeleton className="h-28 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!data) return null;




  return (
    <div className="space-y-5">
      {/* ① Hero Thermometer + Yesterday */}
      <HealthHero
        mtd={data.mtd}
        daysElapsed={data.daysElapsed}
        daysInMonth={data.daysInMonth}
        yesterday={data.yesterday}
        yesterdayCompare={data.d7}
      />

      {/* ② MTD KPI Grid — 4 cards */}
      <MtdKpiGrid
        mtd={data.mtd}
        daysElapsed={data.daysElapsed}
        daysInMonth={data.daysInMonth}
      />

      {/* ③ Alerts (if any, shown prominently) */}
      <AlertsBlock alerts={data.alerts} />

      {/* ④ Detalhes (collapsed by default) */}
      <Accordion type="multiple" className="space-y-2">
        <AccordionItem value="kpis" className="border rounded-lg bg-card/50 border-border/50">
          <AccordionTrigger className="px-4 py-3 text-sm font-semibold hover:no-underline">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-chart-4" />
              KPIs do Dia + Sparklines
            </div>
          </AccordionTrigger>
          <AccordionContent className="px-4 pb-4">
            <div className="flex items-center justify-end mb-3">
              <DailySummaryHeader compareMode={compareMode} onCompareModeChange={setCompareMode} />
            </div>
            <KpiCardsBlock
              today={data.today}
              compare={data.compare}
              compareLabel={data.compareLabel}
              sparklines={data.sparklines}
            />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="diagnostic" className="border rounded-lg bg-card/50 border-border/50">
          <AccordionTrigger className="px-4 py-3 text-sm font-semibold hover:no-underline">
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-chart-2" />
              Por que variou? (Diagnóstico)
            </div>
          </AccordionTrigger>
          <AccordionContent className="px-4 pb-4">
            <DiagnosticBlock drivers={data.revenueDrivers} diagnosticText={data.diagnosticText} />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="funnel" className="border rounded-lg bg-card/50 border-border/50">
          <AccordionTrigger className="px-4 py-3 text-sm font-semibold hover:no-underline">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-chart-3" />
              Funil do Site
            </div>
          </AccordionTrigger>
          <AccordionContent className="px-4 pb-4">
            <FunnelBlock today={data.today} avg7d={data.avg7d} />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="products" className="border rounded-lg bg-card/50 border-border/50">
          <AccordionTrigger className="px-4 py-3 text-sm font-semibold hover:no-underline">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-chart-1" />
              Produtos do Dia
            </div>
          </AccordionTrigger>
          <AccordionContent className="px-4 pb-4">
            <ProductsBlock topProducts={data.topProducts} productAnomalies={data.productAnomalies} />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="chart7d" className="border rounded-lg bg-card/50 border-border/50">
          <AccordionTrigger className="px-4 py-3 text-sm font-semibold hover:no-underline">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-chart-2" />
              Receita vs Investimento — 7 dias
            </div>
          </AccordionTrigger>
          <AccordionContent className="px-4 pb-4">
            <RevenueSpendChart7d series={data.series7d} />
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
