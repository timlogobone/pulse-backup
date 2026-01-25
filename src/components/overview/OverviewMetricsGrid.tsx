import React from "react";
import { OverviewMetricCard } from "./OverviewMetricCard";
import { OverviewMetrics } from "@/hooks/useOverviewMetrics";
import { Skeleton } from "@/components/ui/skeleton";

interface OverviewMetricsGridProps {
  metrics: OverviewMetrics | null;
  isLoading: boolean;
  comparisonLabel?: string;
}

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
    [
      { key: "revenueCaptured", title: "Receita Captada", format: "currency" as const },
      { key: "revenueApproved", title: "Vendas Aprovadas", format: "currency" as const },
      { key: "grossProfit", title: "Lucro Ilíquido Pedido", format: "currency" as const },
      { key: "totalSpend", title: "Investimento", format: "currency" as const },
      { key: "metaAdsSpend", title: "Investimento Meta Ads", format: "currency" as const },
      { key: "freeShippingOrders", title: "Pedidos Frete Grátis", format: "number" as const },
    ],
    // Linha 2 - Pedidos e Performance
    [
      { key: "ordersCaptured", title: "Pedidos Captados", format: "number" as const },
      { key: "ordersInvoiced", title: "Pedidos Faturados", format: "number" as const },
      { key: "conversionRateCaptured", title: "Taxa Conversão", format: "percent" as const },
      { key: "roasInvoiced", title: "ROAS Faturado", format: "decimal" as const, suffix: "x" },
      { key: "googleAdsSpend", title: "Investimento Google Ads", format: "currency" as const },
      { key: "freeShippingPct", title: "% Pedidos Frete Grátis", format: "percent" as const },
    ],
    // Linha 3 - Taxas
    [
      { key: "approvalRateOrders", title: "Taxa de Aprovação", format: "percent" as const },
      { key: "avgTicketCaptured", title: "Ticket Médio Captado", format: "currency" as const },
      { key: "conversionRate", title: "Taxa de Conversão (pagos)", format: "percent" as const },
      { key: "sessions", title: "Sessões", format: "number" as const },
      { key: "cps", title: "CPS", format: "currency" as const },
      { key: "ltv12m", title: "LTV (12 meses)", format: "currency" as const },
    ],
    // Linha 4 - Produtos e Custos
    [
      { key: "approvalRateRevenue", title: "Taxa Aprov. Receita", format: "percent" as const },
      { key: "avgTicketApproved", title: "Ticket Médio Faturado", format: "currency" as const },
      { key: "cpa", title: "CPA", format: "currency" as const },
      { key: "productsPerOrder", title: "Produtos por Pedido", format: "decimal" as const },
      { key: "avgProductPrice", title: "Preço Médio Produto", format: "currency" as const },
      { key: "ordersWithCoupon", title: "Pedidos com Cupom", format: "number" as const },
    ],
  ];

  return (
    <div className="space-y-3">
      {rows.map((row, rowIndex) => (
        <div key={rowIndex} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {row.map((item) => {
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
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
