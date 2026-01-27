import React from "react";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { DollarSign, TrendingUp, ShoppingCart, Target, Eye, MousePointerClick } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";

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

const METRIC_TOOLTIPS = {
  revenue: "Receita faturada acumulada desde o início do mês até hoje (Month-to-Date). Considera apenas pedidos pagos/confirmados.",
  spend: "Valor total investido em mídia paga (Meta Ads + Google Ads) desde o início do mês até hoje.",
  orders: "Quantidade de pedidos aprovados (pagos) acumulados desde o início do mês até hoje.",
  roas: "Return on Ad Spend. Calculado como: Receita Faturada / Investimento Total. Indica quanto retorna para cada R$1 investido.",
  sessions: "Total de sessões (visitas) registradas no site desde o início do mês até hoje.",
  cps: "Custo por Sessão. Calculado como: Investimento Total / Total de Sessões. Indica o custo médio para atrair cada visita.",
};

export function DailyStats({ mtdTotals }: DailyStatsProps) {
  return (
    <TooltipProvider>
      <div className="grid gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
        <MetricCard
          title="Receita MTD"
          value={formatCurrency(mtdTotals.revenue, 2)}
          icon={<DollarSign className="h-4 w-4" />}
          compact
          tooltip={METRIC_TOOLTIPS.revenue}
        />
        <MetricCard
          title="Investimento MTD"
          value={formatCurrency(mtdTotals.spend, 2)}
          icon={<TrendingUp className="h-4 w-4" />}
          compact
          tooltip={METRIC_TOOLTIPS.spend}
        />
        <MetricCard
          title="Pedidos MTD"
          value={formatNumber(mtdTotals.orders_approved)}
          icon={<ShoppingCart className="h-4 w-4" />}
          compact
          tooltip={METRIC_TOOLTIPS.orders}
        />
        <MetricCard
          title="ROAS MTD"
          value={mtdTotals.roas ? `${mtdTotals.roas.toFixed(2)}x` : "-"}
          icon={<Target className="h-4 w-4" />}
          compact
          tooltip={METRIC_TOOLTIPS.roas}
        />
        <MetricCard
          title="Sessões MTD"
          value={formatNumber(mtdTotals.sessions)}
          icon={<Eye className="h-4 w-4" />}
          compact
          tooltip={METRIC_TOOLTIPS.sessions}
        />
        <MetricCard
          title="CPS MTD"
          value={mtdTotals.cps ? formatCurrency(mtdTotals.cps, 2) : "-"}
          icon={<MousePointerClick className="h-4 w-4" />}
          compact
          tooltip={METRIC_TOOLTIPS.cps}
        />
      </div>
    </TooltipProvider>
  );
}
