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
    { title: "Investimento", value: c.spend, prev: p?.spend, format: "currency" as const, tooltip: "Valor total gasto em anúncios no período selecionado. Monitore para garantir que o budget está sendo consumido de forma saudável. Se crescer sem acompanhar receita, revise a alocação." },
    { title: "Impressões", value: c.impressions, prev: p?.impressions, format: "number" as const, tooltip: "Quantas vezes seus anúncios foram exibidos (incluindo repetições). Volume alto com poucas conversões pode indicar problema de segmentação ou criativo." },
    { title: "Alcance", value: c.reach, prev: p?.reach, format: "number" as const, tooltip: "Número de pessoas únicas que viram seus anúncios. Diferente de impressões, cada pessoa é contada uma vez. Alcance estagnado com frequência alta = audiência saturada." },
    { title: "Frequência", value: c.frequency, prev: p?.frequency, format: "decimal" as const, tooltip: "Média de vezes que cada pessoa viu seu anúncio (Impressões ÷ Alcance). Acima de 3.0 indica saturação — hora de renovar criativos ou expandir audiência." },
    { title: "CPM", value: c.cpm, prev: p?.cpm, format: "currency" as const, invertDelta: true, tooltip: "Custo por Mil Impressões (Spend ÷ Impressões × 1000). Mede a eficiência de compra de mídia. CPM subindo = competição maior ou audiência saturada. Queda é positiva." },
    { title: "Cliques", value: c.clicks, prev: p?.clicks, format: "number" as const, tooltip: "Total de cliques em qualquer parte do anúncio (incluindo curtidas, comentários, compartilhamentos). Para medir tráfego real, use 'Cliques Link'." },
    { title: "CTR", value: c.ctr, prev: p?.ctr, format: "percent" as const, tooltip: "Taxa de Cliques Geral (Cliques ÷ Impressões × 100). Mede o engajamento total com o anúncio. Benchmark e-commerce: acima de 1% é bom." },
    { title: "Cliques Link", value: c.linkClicks, prev: p?.linkClicks, format: "number" as const, tooltip: "Cliques que efetivamente direcionaram para seu site/landing page. Este é o número que realmente importa para geração de tráfego qualificado." },
    { title: "CTR Link", value: c.ctrLink, prev: p?.ctrLink, format: "percent" as const, tooltip: "Taxa de Cliques no Link (Cliques Link ÷ Impressões × 100). Mede a eficiência do anúncio em gerar tráfego. Abaixo de 0.8% = criativo ou CTA fracos." },
    { title: "ThumbStop", value: c.thumbStopRatio, prev: p?.thumbStopRatio, format: "percent" as const, tooltip: "Taxa de parada do polegar (Views 3s ÷ Impressões × 100). Mede se o início do vídeo prende atenção. Abaixo de 25% = os primeiros 3 segundos precisam melhorar." },
    { title: "Vendas", value: c.purchases, prev: p?.purchases, format: "number" as const, tooltip: "Total de compras atribuídas aos anúncios pelo pixel do Meta (janela de atribuição padrão: 7 dias clique, 1 dia visualização). Compare com dados reais da loja." },
    { title: "Receita", value: c.revenue, prev: p?.revenue, format: "currency" as const, tooltip: "Receita total atribuída aos anúncios pelo pixel do Meta. Pode divergir da receita real da loja por diferenças de atribuição. Use como referência relativa." },
    { title: "ROAS", value: c.roas, prev: p?.roas, format: "decimal" as const, tooltip: "Return on Ad Spend (Receita ÷ Investimento). Um ROAS de 3.0 significa R$3 de receita para cada R$1 investido. Abaixo de 2.0 geralmente é insustentável." },
    { title: "CPA", value: c.cpa, prev: p?.cpa, format: "currency" as const, invertDelta: true, tooltip: "Custo por Aquisição (Investimento ÷ Vendas). Quanto custa cada venda. Queda no CPA é positiva. Compare com seu ticket médio — CPA deve ser significativamente menor." },
    { title: "Hook/Connect", value: c.hookConnectRate, prev: p?.hookConnectRate, format: "percent" as const, tooltip: "Taxa de conexão (Landing Page Views ÷ Cliques Link × 100). Mede quantos cliques realmente chegam ao site. Abaixo de 60% = site lento ou problema de carregamento." },
    { title: "CPS", value: c.cps ?? 0, prev: p?.cps, format: "currency" as const, invertDelta: true, tooltip: "Custo por Sessão (Investimento ÷ Sessões Meta). Quanto custa cada visita ao site vinda de ads. Queda é positiva. Compare com CPS orgânico para avaliar eficiência." },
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
