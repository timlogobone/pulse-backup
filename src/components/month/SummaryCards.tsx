import React from "react";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { DollarSign, TrendingUp, ShoppingCart, Target } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";

interface SummaryCardsProps {
  mtd: {
    revenue: number;
    spend: number;
    orders: number;
    roas: number;
  };
}

const METRIC_TOOLTIPS = {
  revenue: "Receita faturada acumulada desde o início do mês até hoje (Month-to-Date). Considera apenas pedidos pagos/confirmados.",
  spend: "Valor total investido em mídia paga (Meta Ads + Google Ads) desde o início do mês até hoje.",
  orders: "Quantidade de pedidos aprovados (pagos) acumulados desde o início do mês até hoje.",
  roas: "Return on Ad Spend. Calculado como: Receita Faturada / Investimento Total. Indica quanto retorna para cada R$1 investido.",
};

export function SummaryCards({ mtd }: SummaryCardsProps) {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  return (
    <TooltipProvider>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Receita MTD"
          value={formatCurrency(mtd.revenue)}
          icon={<DollarSign className="h-5 w-5" />}
          tooltip={METRIC_TOOLTIPS.revenue}
        />
        <MetricCard
          title="Investimento MTD"
          value={formatCurrency(mtd.spend)}
          icon={<TrendingUp className="h-5 w-5" />}
          tooltip={METRIC_TOOLTIPS.spend}
        />
        <MetricCard
          title="Pedidos MTD"
          value={mtd.orders.toString()}
          icon={<ShoppingCart className="h-5 w-5" />}
          tooltip={METRIC_TOOLTIPS.orders}
        />
        <MetricCard
          title="ROAS MTD"
          value={mtd.roas > 0 ? `${mtd.roas.toFixed(2)}x` : "-"}
          icon={<Target className="h-5 w-5" />}
          tooltip={METRIC_TOOLTIPS.roas}
        />
      </div>
    </TooltipProvider>
  );
}
