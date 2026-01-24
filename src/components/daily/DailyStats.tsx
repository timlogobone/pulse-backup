import React from "react";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { DollarSign, TrendingUp, ShoppingCart, Target } from "lucide-react";

interface DailyStatsProps {
  mtdTotals: {
    revenue: number;
    spend: number;
    orders_approved: number;
    roas: number | null;
  };
}

export function DailyStats({ mtdTotals }: DailyStatsProps) {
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
        value={formatCurrency(mtdTotals.revenue)}
        icon={<DollarSign className="h-5 w-5" />}
      />
      <MetricCard
        title="Investimento MTD"
        value={formatCurrency(mtdTotals.spend)}
        icon={<TrendingUp className="h-5 w-5" />}
      />
      <MetricCard
        title="Pedidos MTD"
        value={mtdTotals.orders_approved.toString()}
        icon={<ShoppingCart className="h-5 w-5" />}
      />
      <MetricCard
        title="ROAS MTD"
        value={mtdTotals.roas ? `${mtdTotals.roas.toFixed(2)}x` : "-"}
        icon={<Target className="h-5 w-5" />}
      />
    </div>
  );
}
