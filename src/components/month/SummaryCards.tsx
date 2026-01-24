import React from "react";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { DollarSign, TrendingUp, ShoppingCart, Target } from "lucide-react";

interface SummaryCardsProps {
  mtd: {
    revenue: number;
    spend: number;
    orders: number;
    roas: number;
  };
}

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
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <MetricCard
        title="Receita MTD"
        value={formatCurrency(mtd.revenue)}
        icon={<DollarSign className="h-5 w-5" />}
      />
      <MetricCard
        title="Investimento MTD"
        value={formatCurrency(mtd.spend)}
        icon={<TrendingUp className="h-5 w-5" />}
      />
      <MetricCard
        title="Pedidos MTD"
        value={mtd.orders.toString()}
        icon={<ShoppingCart className="h-5 w-5" />}
      />
      <MetricCard
        title="ROAS MTD"
        value={mtd.roas > 0 ? `${mtd.roas.toFixed(2)}x` : "-"}
        icon={<Target className="h-5 w-5" />}
      />
    </div>
  );
}
