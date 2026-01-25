import React from "react";
import { OverviewMetricCard } from "./OverviewMetricCard";
import { OverviewMetrics } from "@/hooks/useOverviewMetrics";
import { Skeleton } from "@/components/ui/skeleton";

interface OverviewMetricsGridProps {
  metrics: OverviewMetrics | null;
  isLoading: boolean;
}

export function OverviewMetricsGrid({ metrics, isLoading }: OverviewMetricsGridProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {Array.from({ length: 24 }).map((_, i) => (
          <Skeleton key={i} className="h-20" />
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
      { key: "revenueApproved", title: "Receita Faturada", format: "currency" as const },
      { key: "grossOrderValue", title: "Valor Bruto Pedidos", format: "currency" as const },
      { key: "shippingValue", title: "Valor de Frete", format: "currency" as const },
      { key: "totalSpend", title: "Investimento Ads", format: "currency" as const },
      { key: "netRevenue", title: "Receita Líquida", format: "currency" as const },
    ],
    // Linha 2 - Pedidos e Performance
    [
      { key: "ordersCaptured", title: "Pedidos Captados", format: "number" as const },
      { key: "ordersInvoiced", title: "Pedidos Faturados", format: "number" as const },
      { key: "conversionRate", title: "Taxa de Conversão", format: "percent" as const },
      { key: "roasInvoiced", title: "ROAS Faturado", format: "decimal" as const, suffix: "x" },
      { key: "avgTicketCaptured", title: "Ticket Médio Captado", format: "currency" as const },
      { key: "cps", title: "CPS Geral", format: "currency" as const },
    ],
    // Linha 3 - Taxas e Custos
    [
      { key: "approvalRate", title: "Taxa de Aprovação", format: "percent" as const },
      { key: "avgTicketApproved", title: "Ticket Médio Faturado", format: "currency" as const },
      { key: "sessions", title: "Sessões", format: "number" as const },
      { key: "cpa", title: "CPA", format: "currency" as const },
      { key: "googleAdsSpend", title: "Google Ads", format: "currency" as const },
      { key: "metaAdsSpend", title: "Meta Ads", format: "currency" as const },
    ],
    // Linha 4 - Extras
    [
      { key: "totalDiscount", title: "Total Descontos", format: "currency" as const },
      { key: "freeShippingOrders", title: "Pedidos Frete Grátis", format: "number" as const },
      { key: "freeShippingPct", title: "% Frete Grátis", format: "percent" as const },
      { key: "margin", title: "Margem Bruta", format: "percent" as const },
      { key: "addToCartRate", title: "Add to Cart Rate", format: "percent" as const },
      { key: "checkoutRate", title: "Checkout Rate", format: "percent" as const },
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
