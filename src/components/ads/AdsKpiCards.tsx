import React from "react";
import { OverviewMetricCard } from "@/components/overview/OverviewMetricCard";
import type { MetaAdsKpis } from "@/hooks/useMetaAdsAnalysis";

interface AdsKpiCardsProps {
  current: MetaAdsKpis;
  comparison: MetaAdsKpis | null;
  comparisonLabel: string | null;
}

function delta(cur: number, prev: number) {
  if (!prev) return { delta: 0, deltaType: "neutral" as const };
  const d = ((cur - prev) / prev) * 100;
  return { delta: d, deltaType: d > 0 ? ("positive" as const) : d < 0 ? ("negative" as const) : ("neutral" as const) };
}

export function AdsKpiCards({ current, comparison, comparisonLabel }: AdsKpiCardsProps) {
  const c = current;
  const p = comparison;

  const cards = [
    { title: "Investimento", value: c.spend, prev: p?.spend, format: "currency" as const },
    { title: "Impressões", value: c.impressions, prev: p?.impressions, format: "number" as const },
    { title: "Alcance", value: c.reach, prev: p?.reach, format: "number" as const },
    { title: "Frequência", value: c.frequency, prev: p?.frequency, format: "decimal" as const },
    { title: "CPM", value: c.cpm, prev: p?.cpm, format: "currency" as const, invertDelta: true },
    { title: "Cliques", value: c.clicks, prev: p?.clicks, format: "number" as const },
    { title: "CTR", value: c.ctr, prev: p?.ctr, format: "percent" as const },
    { title: "Cliques Link", value: c.linkClicks, prev: p?.linkClicks, format: "number" as const },
    { title: "CTR Link", value: c.ctrLink, prev: p?.ctrLink, format: "percent" as const },
    { title: "ThumbStop", value: c.thumbStopRatio, prev: p?.thumbStopRatio, format: "percent" as const, tooltip: "Video views 3s / Impressões" },
    { title: "Vendas", value: c.purchases, prev: p?.purchases, format: "number" as const },
    { title: "Receita", value: c.revenue, prev: p?.revenue, format: "currency" as const },
    { title: "ROAS", value: c.roas, prev: p?.roas, format: "decimal" as const },
    { title: "CPA", value: c.cpa, prev: p?.cpa, format: "currency" as const, invertDelta: true },
    { title: "Hook/Connect", value: c.hookConnectRate, prev: p?.hookConnectRate, format: "percent" as const, tooltip: "Landing Page Views / Cliques Link" },
    { title: "CPS", value: c.cps ?? 0, prev: p?.cps, format: "currency" as const, invertDelta: true, tooltip: "Custo por Sessão (Spend / Sessões Meta)" },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-5 gap-3">
      {cards.map((card) => {
        const d = card.prev != null ? delta(card.value, card.prev) : { delta: 0, deltaType: "neutral" as const };
        // Invert delta type for cost metrics (lower is better)
        let finalDeltaType = d.deltaType;
        if (card.invertDelta && d.deltaType !== "neutral") {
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
