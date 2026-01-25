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

// Formatting utilities following Axioly standards
function formatCurrency(value: number, decimals = 2): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function DailyStats({ mtdTotals }: DailyStatsProps) {
  return (
    <div className="grid gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
      <MetricCard
        title="Receita MTD"
        value={formatCurrency(mtdTotals.revenue, 2)}
        icon={<DollarSign className="h-4 w-4" />}
        compact
      />
      <MetricCard
        title="Investimento MTD"
        value={formatCurrency(mtdTotals.spend, 2)}
        icon={<TrendingUp className="h-4 w-4" />}
        compact
      />
      <MetricCard
        title="Pedidos MTD"
        value={formatNumber(mtdTotals.orders_approved)}
        icon={<ShoppingCart className="h-4 w-4" />}
        compact
      />
      <MetricCard
        title="ROAS MTD"
        value={mtdTotals.roas ? `${mtdTotals.roas.toFixed(2)}x` : "-"}
        icon={<Target className="h-4 w-4" />}
        compact
      />
      <MetricCard
        title="Sessões MTD"
        value={formatNumber(mtdTotals.sessions)}
        icon={<Eye className="h-4 w-4" />}
        compact
      />
      <MetricCard
        title="CPS MTD"
        value={mtdTotals.cps ? formatCurrency(mtdTotals.cps, 2) : "-"}
        icon={<MousePointerClick className="h-4 w-4" />}
        compact
      />
    </div>
  );
}
