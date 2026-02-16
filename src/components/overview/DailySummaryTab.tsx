import React, { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useDailySummary, type CompareMode } from "@/hooks/useDailySummary";
import { DailySummaryHeader } from "./daily-summary/DailySummaryHeader";
import { KpiCardsBlock } from "./daily-summary/KpiCardsBlock";
import { DiagnosticBlock } from "./daily-summary/DiagnosticBlock";
import { FunnelBlock } from "./daily-summary/FunnelBlock";
import { ProductsBlock } from "./daily-summary/ProductsBlock";
import { MtdBlock } from "./daily-summary/MtdBlock";
import { AlertsBlock } from "./daily-summary/AlertsBlock";
import { RevenueSpendChart7d } from "./daily-summary/RevenueSpendChart7d";

export function DailySummaryTab() {
  const [compareMode, setCompareMode] = useState<CompareMode>("d7");
  const { data, isLoading } = useDailySummary(compareMode);

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3, 4].map((i) => (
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
    <div className="space-y-4">
      {/* Header with compare mode toggle */}
      <div className="flex items-center justify-end">
        <DailySummaryHeader compareMode={compareMode} onCompareModeChange={setCompareMode} />
      </div>

      {/* Bloco 1: Hoje em 30 Segundos */}
      <KpiCardsBlock
        today={data.today}
        compare={data.compare}
        compareLabel={data.compareLabel}
        sparklines={data.sparklines}
      />

      {/* Bloco 2: Por que variou? (Diagnóstico) */}
      <DiagnosticBlock drivers={data.revenueDrivers} diagnosticText={data.diagnosticText} />

      {/* Bloco 4: Funil do Site */}
      <FunnelBlock today={data.today} avg7d={data.avg7d} />

      {/* Bloco 5: Produtos do Dia */}
      <ProductsBlock topProducts={data.topProducts} productAnomalies={data.productAnomalies} />

      {/* Bloco 6: MTD + Metas + Projeção */}
      <MtdBlock mtd={data.mtd} daysElapsed={data.daysElapsed} daysInMonth={data.daysInMonth} />

      {/* Bônus: Receita vs Investimento 7d */}
      <RevenueSpendChart7d series={data.series7d} />

      {/* Alertas (rodapé) */}
      <AlertsBlock alerts={data.alerts} />
    </div>
  );
}
