import React from "react";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { DollarSign, TrendingUp, ShoppingCart, Target, Eye, MousePointerClick } from "lucide-react";

interface DailyStatsProps {
  mtdTotals: {
    revenue: number;
    spend: number;
    orders_approved: number;
    sessions: number;
    roas: number | null;
    cps: number | null;
    conv_rate: number | null;
    ticket: number | null;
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
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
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
      <MetricCard
        title="Sessões MTD"
        value={mtdTotals.sessions.toLocaleString("pt-BR")}
        icon={<Eye className="h-5 w-5" />}
      />
      <MetricCard
        title="CPS MTD"
        value={mtdTotals.cps ? `R$ ${mtdTotals.cps.toFixed(2)}` : "-"}
        icon={<MousePointerClick className="h-5 w-5" />}
      />
    </div>
  );
}
