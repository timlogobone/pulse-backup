import React from "react";
import { OverviewMetricCard } from "@/components/overview/OverviewMetricCard";
import type { GoogleAdsKpis } from "@/hooks/useGoogleAdsAnalysis";

interface Props {
  current: GoogleAdsKpis;
  comparison: GoogleAdsKpis | null;
  comparisonLabel: string | null;
}

function delta(cur: number, prev: number) {
  if (!prev) return { delta: 0, deltaType: "neutral" as const };
  const d = ((cur - prev) / prev) * 100;
  return { delta: d, deltaType: d > 0 ? ("positive" as const) : d < 0 ? ("negative" as const) : ("neutral" as const) };
}

export function GoogleAdsKpiCards({ current, comparison, comparisonLabel }: Props) {
  const c = current;
  const p = comparison;

  const cards = [
    { title: "Investimento", value: c.spend, prev: p?.spend, format: "currency" as const, tooltip: "Valor total investido em Google Ads no período. Monitore a relação com conversões para garantir eficiência." },
    { title: "Conversões", value: c.conversions, prev: p?.conversions, format: "number" as const, tooltip: "Total de conversões (compras) atribuídas ao Google Ads via GA4 ou API direta." },
    { title: "CPA", value: c.cpa, prev: p?.cpa, format: "currency" as const, invertDelta: true, tooltip: "Custo por Aquisição (Investimento ÷ Conversões). Queda é positiva. Compare com seu ticket médio." },
    { title: "Cliques", value: c.clicks, prev: p?.clicks, format: "number" as const, tooltip: "Total de cliques nos anúncios do Google. Mais cliques com menos conversões = problema de landing page." },
    { title: "Impressões", value: c.impressions, prev: p?.impressions, format: "number" as const, tooltip: "Quantas vezes seus anúncios foram exibidos. Volume alto com poucos cliques = anúncios pouco atrativos." },
    { title: "CTR", value: c.ctr, prev: p?.ctr, format: "percent" as const, tooltip: "Click-Through Rate (Cliques ÷ Impressões × 100). Benchmark Search: >2%. Display: >0.5%. Abaixo = revisar copy dos anúncios." },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
      {cards.map((card) => {
        const d = card.prev != null ? delta(card.value, card.prev) : { delta: 0, deltaType: "neutral" as const };
        let finalDeltaType = d.deltaType;
        if ((card as any).invertDelta && d.deltaType !== "neutral") {
          finalDeltaType = d.deltaType === "positive" ? "negative" : "positive";
        }
        return (
          <OverviewMetricCard
            key={card.title}
            title={card.title}
            value={card.value}
            format={card.format}
            delta={d.delta}
            deltaType={finalDeltaType}
            previousValue={card.prev ?? undefined}
            comparisonLabel={comparisonLabel}
            tooltip={card.tooltip}
          />
        );
      })}
    </div>
  );
}
