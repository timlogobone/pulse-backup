import React from "react";
import { OverviewMetricCard } from "./OverviewMetricCard";
import { OverviewMetrics } from "@/hooks/useOverviewMetrics";
import { Skeleton } from "@/components/ui/skeleton";
import { TooltipProvider } from "@/components/ui/tooltip";

interface OverviewMetricsGridProps {
  metrics: OverviewMetrics | null;
  isLoading: boolean;
  comparisonLabel?: string | null;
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

function generateDiagnostic(metrics: OverviewMetrics): string[] {
  const insights: string[] = [];
  const m = metrics;

  // Revenue driver analysis
  const revDelta = m.revenueApproved.delta;
  const ordersDelta = m.ordersInvoiced.delta;
  const ticketDelta = m.avgTicketApproved.delta;

  if (revDelta > 2) {
    if (Math.abs(ordersDelta) > Math.abs(ticketDelta)) {
      insights.push(`Receita ↑ por pedidos ↑ (${ordersDelta > 0 ? "+" : ""}${ordersDelta.toFixed(1)}%), ticket ${Math.abs(ticketDelta) < 2 ? "estável" : ticketDelta > 0 ? "↑" : "↓"}`);
    } else {
      insights.push(`Receita ↑ por ticket ↑ (${ticketDelta > 0 ? "+" : ""}${ticketDelta.toFixed(1)}%), pedidos ${Math.abs(ordersDelta) < 2 ? "estáveis" : ordersDelta > 0 ? "↑" : "↓"}`);
    }
  } else if (revDelta < -2) {
    if (Math.abs(ordersDelta) > Math.abs(ticketDelta)) {
      insights.push(`Receita ↓ por queda em pedidos (${ordersDelta.toFixed(1)}%)`);
    } else {
      insights.push(`Receita ↓ por queda no ticket (${ticketDelta.toFixed(1)}%)`);
    }
  }

  // Approval rate bottleneck
  if (m.approvalRateOrders.delta < -3) {
    insights.push(`Aprovação ↓ (${m.approvalRateOrders.delta.toFixed(1)}%) está freando faturado`);
  }

  // Conversion signal
  const convDelta = m.conversionRate.delta;
  if (convDelta < -5) {
    insights.push(`Conversão ↓ (${convDelta.toFixed(1)}%) — verificar tráfego`);
  } else if (convDelta > 5) {
    insights.push(`Conversão ↑ (+${convDelta.toFixed(1)}%) — tráfego qualificado`);
  }

  // ROAS
  if (m.roasInvoiced.delta < -10) {
    insights.push(`ROAS ↓ (${m.roasInvoiced.delta.toFixed(1)}%) — eficiência caindo`);
  }

  // CPA
  if (m.cpa.delta > 10) {
    insights.push(`CPA ↑ (+${m.cpa.delta.toFixed(1)}%) — aquisição mais cara`);
  }

  return insights.length > 0 ? insights : ["Performance dentro da normalidade no período."];
}

export function OverviewMetricsGrid({ metrics, isLoading, comparisonLabel = null }: OverviewMetricsGridProps) {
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

  const columns = [
    {
      label: "💰 Receita",
      metrics: [
        { key: "revenueCaptured", title: "Receita Captada", format: "currency" as const },
        { key: "revenueApproved", title: "Vendas Aprovadas", format: "currency" as const },
        { key: "grossProfit", title: "Lucro Ilíquido Pedido", format: "currency" as const },
        { key: "approvalRateRevenue", title: "Aprov. Receita", format: "percent" as const },
      ],
    },
    {
      label: "🎫 Ticket",
      metrics: [
        { key: "avgTicketCaptured", title: "Ticket Captado", format: "currency" as const },
        { key: "avgTicketApproved", title: "Ticket Faturado", format: "currency" as const },
        { key: "avgProductPrice", title: "Preço Médio Produto", format: "currency" as const },
        { key: "productsPerOrder", title: "Produtos por Pedido", format: "decimal" as const },
      ],
    },
    {
      label: "📦 Pedidos",
      metrics: [
        { key: "ordersCaptured", title: "Pedidos Captados", format: "number" as const },
        { key: "ordersInvoiced", title: "Pedidos Faturados", format: "number" as const },
        { key: "approvalRateOrders", title: "Taxa de Aprovação", format: "percent" as const },
        { key: "ordersWithCoupon", title: "Pedidos com Cupom", format: "number" as const },
      ],
    },
    {
      label: "📡 Mídia",
      metrics: [
        { key: "totalSpend", title: "Investimento Total", format: "currency" as const },
        { key: "metaAdsSpend", title: "Meta Ads", format: "currency" as const },
        { key: "googleAdsSpend", title: "Google Ads", format: "currency" as const },
        { key: "roasInvoiced", title: "ROAS Faturado", format: "decimal" as const, suffix: "x" },
      ],
    },
    {
      label: "⚡ Eficiência",
      metrics: [
        { key: "cpa", title: "CPA", format: "currency" as const, invertDelta: true },
        { key: "cps", title: "CPS", format: "currency" as const, invertDelta: true },
        { key: "conversionRateCaptured", title: "Conversão Captada", format: "percent" as const },
        { key: "conversionRate", title: "Conversão (pagos)", format: "percent" as const },
      ],
    },
    {
      label: "🔄 Tráfego",
      metrics: [
        { key: "sessions", title: "Sessões", format: "number" as const },
        { key: "ltv12m", title: "LTV (12 meses)", format: "currency" as const },
        { key: "freeShippingOrders", title: "Frete Grátis (qtd)", format: "number" as const },
        { key: "freeShippingPct", title: "% Frete Grátis", format: "percent" as const },
      ],
    },
  ];

  const diagnostics = generateDiagnostic(metrics);

  return (
    <TooltipProvider>
       <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {columns.map((col, colIndex) => (
            <div key={colIndex} className="flex flex-col gap-3">
              <p className="text-xs font-medium text-muted-foreground">{col.label}</p>
              {col.metrics.map((item) => {
                const metric = metrics[item.key as keyof OverviewMetrics];
                const effectiveDeltaType = (item as any).invertDelta && metric?.deltaType !== "neutral"
                  ? (metric?.deltaType === "positive" ? "negative" : "positive") as "positive" | "negative"
                  : metric?.deltaType;
                return (
                  <OverviewMetricCard
                    key={item.key}
                    title={item.title}
                    value={metric?.value || 0}
                    delta={metric?.delta}
                    deltaType={effectiveDeltaType}
                    previousValue={metric?.previousValue}
                    comparisonLabel={comparisonLabel}
                    format={item.format}
                    suffix={item.suffix}
                    tooltip={METRIC_TOOLTIPS[item.key]}
                  />
                );
              })}
            </div>
          ))}
        </div>

        {/* Mini Diagnóstico Automático */}
        <div className="flex flex-wrap gap-2 px-1">
          {diagnostics.map((d, i) => (
            <span
              key={i}
              className="inline-flex items-center text-xs px-3 py-1.5 rounded-full bg-muted/60 text-muted-foreground border border-border/50"
            >
              {d}
            </span>
          ))}
        </div>
      </div>
    </TooltipProvider>
  );
}
