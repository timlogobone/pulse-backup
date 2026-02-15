import React from "react";
import { OverviewMetricCard } from "./OverviewMetricCard";
import { OverviewMetrics } from "@/hooks/useOverviewMetrics";
import { Skeleton } from "@/components/ui/skeleton";
import { TooltipProvider } from "@/components/ui/tooltip";

interface OverviewMetricsGridProps {
  metrics: OverviewMetrics | null;
  isLoading: boolean;
  comparisonLabel?: string;
}

const METRIC_TOOLTIPS: Record<string, string> = {
  revenueCaptured: "Valor total de todos os pedidos realizados no período, independente do status de pagamento.",
  revenueApproved: "Valor total dos pedidos que foram efetivamente pagos ou confirmados no período.",
  grossProfit: "Lucro bruto dos produtos antes de descontos, fretes e taxas. Calculado com base no custo dos produtos.",
  totalSpend: "Valor total investido em mídia paga (Meta Ads + Google Ads) no período selecionado.",
  metaAdsSpend: "Valor investido especificamente em campanhas do Meta Ads (Facebook e Instagram) no período.",
  freeShippingOrders: "Quantidade de pedidos em que o frete foi gratuito (valor de frete igual a zero).",
  ordersCaptured: "Quantidade total de pedidos criados no período, independente do status de pagamento.",
  ordersInvoiced: "Quantidade de pedidos que foram efetivamente pagos ou confirmados no período.",
  conversionRateCaptured: "Taxa de conversão considerando todos os pedidos captados. Calculado como: (Pedidos Captados / Sessões) × 100.",
  roasInvoiced: "Return on Ad Spend Faturado. Calculado como: Receita Faturada / Investimento Total.",
  googleAdsSpend: "Valor investido especificamente em campanhas do Google Ads no período.",
  freeShippingPct: "Percentual de pedidos com frete grátis em relação ao total de pedidos captados.",
  approvalRateOrders: "Taxa de conversão de pedidos captados para faturados. Calculado como: (Pedidos Faturados / Pedidos Captados) × 100.",
  avgTicketCaptured: "Valor médio por pedido captado. Calculado como: Receita Captada / Pedidos Captados.",
  conversionRate: "Taxa de conversão considerando apenas pedidos pagos. Calculado como: (Pedidos Pagos / Sessões) × 100.",
  sessions: "Total de sessões (visitas) registradas no site durante o período selecionado.",
  cps: "Custo por Sessão. Calculado como: Investimento Total / Total de Sessões.",
  ltv12m: "Lifetime Value estimado para 12 meses. Representa o valor médio que um cliente gera ao longo de um ano.",
  approvalRateRevenue: "Taxa de aprovação baseada em receita. Calculado como: (Receita Faturada / Receita Captada) × 100.",
  avgTicketApproved: "Valor médio por pedido faturado. Calculado como: Receita Faturada / Pedidos Faturados.",
  cpa: "Custo por Aquisição. Calculado como: Investimento Total / Pedidos Faturados.",
  productsPerOrder: "Média de produtos por pedido. Indica a quantidade média de itens vendidos em cada transação.",
  avgProductPrice: "Preço médio dos produtos vendidos. Calculado como: Receita Total de Produtos / Quantidade Total de Produtos.",
  ordersWithCoupon: "Quantidade de pedidos em que um código de cupom promocional foi aplicado.",
};

export function OverviewMetricsGrid({ metrics, isLoading, comparisonLabel = "VS MTD" }: OverviewMetricsGridProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {Array.from({ length: 24 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        Sem dados disponíveis para o período selecionado.
      </div>
    );
  }

  const rows = [
    // Linha 1 - Receita e Valores
    {
      label: "💰 Receita",
      metrics: [
        { key: "revenueCaptured", title: "Receita Captada", format: "currency" as const },
        { key: "revenueApproved", title: "Vendas Aprovadas", format: "currency" as const },
        { key: "grossProfit", title: "Lucro Ilíquido Pedido", format: "currency" as const },
        { key: "totalSpend", title: "Investimento", format: "currency" as const },
        { key: "metaAdsSpend", title: "Investimento Meta Ads", format: "currency" as const },
        { key: "freeShippingOrders", title: "Pedidos Frete Grátis", format: "number" as const },
      ],
    },
    // Linha 2 - Pedidos e Performance
    {
      label: "📦 Pedidos",
      metrics: [
        { key: "ordersCaptured", title: "Pedidos Captados", format: "number" as const },
        { key: "ordersInvoiced", title: "Pedidos Faturados", format: "number" as const },
        { key: "conversionRateCaptured", title: "Taxa Conversão", format: "percent" as const },
        { key: "roasInvoiced", title: "ROAS Faturado", format: "decimal" as const, suffix: "x" },
        { key: "googleAdsSpend", title: "Investimento Google Ads", format: "currency" as const },
        { key: "freeShippingPct", title: "% Pedidos Frete Grátis", format: "percent" as const },
      ],
    },
    // Linha 3 - Mídia e Tráfego
    {
      label: "📡 Mídia & Tráfego",
      metrics: [
        { key: "approvalRateOrders", title: "Taxa de Aprovação", format: "percent" as const },
        { key: "avgTicketCaptured", title: "Ticket Médio Captado", format: "currency" as const },
        { key: "conversionRate", title: "Taxa de Conversão (pagos)", format: "percent" as const },
        { key: "sessions", title: "Sessões", format: "number" as const },
        { key: "cps", title: "CPS", format: "currency" as const },
        { key: "ltv12m", title: "LTV (12 meses)", format: "currency" as const },
      ],
    },
    // Linha 4 - Eficiência
    {
      label: "⚡ Eficiência",
      metrics: [
        { key: "approvalRateRevenue", title: "Taxa Aprov. Receita", format: "percent" as const },
        { key: "avgTicketApproved", title: "Ticket Médio Faturado", format: "currency" as const },
        { key: "cpa", title: "CPA", format: "currency" as const },
        { key: "productsPerOrder", title: "Produtos por Pedido", format: "decimal" as const },
        { key: "avgProductPrice", title: "Preço Médio Produto", format: "currency" as const },
        { key: "ordersWithCoupon", title: "Pedidos com Cupom", format: "number" as const },
      ],
    },
  ];

  return (
    <TooltipProvider>
      <div className="space-y-4">
        {rows.map((row, rowIndex) => (
          <div key={rowIndex}>
            <p className="text-xs font-medium text-muted-foreground mb-2">{row.label}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {row.metrics.map((item) => {
                const metric = metrics[item.key as keyof OverviewMetrics];
                return (
                  <OverviewMetricCard
                    key={item.key}
                    title={item.title}
                    value={metric?.value || 0}
                    delta={metric?.delta}
                    deltaType={metric?.deltaType}
                    previousValue={metric?.previousValue}
                    comparisonLabel={comparisonLabel}
                    format={item.format}
                    suffix={item.suffix}
                    tooltip={METRIC_TOOLTIPS[item.key]}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </TooltipProvider>
  );
}
