import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Minus, DollarSign, ShoppingCart, Target, Percent, Users, MousePointer } from "lucide-react";
import { cn } from "@/lib/utils";
import { RegionalPerformanceComparison } from "@/hooks/useRegionalAdsPerformance";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface RegionalKPICardsProps {
  comparison: RegionalPerformanceComparison | null;
  sessionsTotal?: number;
  conversionRateTotal?: number;
}

function formatCurrency(value: number): string {
  if (value >= 1000000) {
    return `R$ ${(value / 1000000).toFixed(2)}M`;
  }
  if (value >= 1000) {
    return `R$ ${(value / 1000).toFixed(1)}K`;
  }
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR").format(Math.round(value));
}

function calculateVariation(current: number, previous: number): number {
  if (previous === 0) return 0;
  return ((current - previous) / previous) * 100;
}

interface MetricCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  variation?: number;
  inverted?: boolean;
  tooltip?: string;
}

function MetricCard({ icon, label, value, variation, inverted = false, tooltip }: MetricCardProps) {
  const hasVariation = variation !== undefined && variation !== 0;
  const isPositive = inverted ? variation! < 0 : variation! > 0;

  const content = (
    <Card className="bg-card/50 border-border/50 hover:bg-card/70 transition-colors">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-2">
          <div className="p-1.5 rounded-md bg-primary/10 text-primary">
            {icon}
          </div>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
        <p className="text-xl font-bold tabular-nums">{value}</p>
        {hasVariation && (
          <div
            className={cn(
              "flex items-center gap-1 text-xs mt-1",
              isPositive ? "text-emerald-400" : "text-red-400"
            )}
          >
            {isPositive ? (
              <TrendingUp className="h-3 w-3" />
            ) : (
              <TrendingDown className="h-3 w-3" />
            )}
            <span className="tabular-nums">{Math.abs(variation!).toFixed(1)}%</span>
            <span className="text-muted-foreground">vs anterior</span>
          </div>
        )}
        {variation === 0 && (
          <div className="flex items-center gap-1 text-xs mt-1 text-muted-foreground">
            <Minus className="h-3 w-3" />
            <span>Sem variação</span>
          </div>
        )}
      </CardContent>
    </Card>
  );

  if (tooltip) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>{content}</TooltipTrigger>
          <TooltipContent>
            <p className="text-sm">{tooltip}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return content;
}

export function RegionalKPICards({ comparison, sessionsTotal, conversionRateTotal }: RegionalKPICardsProps) {
  const current = comparison?.current;
  const previous = comparison?.previous;

  if (!current) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[...Array(6)].map((_, i) => (
          <Card key={i} className="bg-card/50 border-border/50">
            <CardContent className="p-4">
              <div className="h-4 w-20 bg-muted animate-pulse rounded mb-2" />
              <div className="h-6 w-16 bg-muted animate-pulse rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const revenueVariation = previous ? calculateVariation(current.totalRevenue, previous.totalRevenue) : undefined;
  const ordersVariation = previous ? calculateVariation(current.totalOrders, previous.totalOrders) : undefined;
  const spendVariation = previous ? calculateVariation(current.totalSpend, previous.totalSpend) : undefined;
  const roasVariation = previous ? calculateVariation(current.avgRoas, previous.avgRoas) : undefined;
  const marginVariation = previous ? calculateVariation(current.avgMargin, previous.avgMargin) : undefined;

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      <MetricCard
        icon={<DollarSign className="h-4 w-4" />}
        label="Vendas Total"
        value={formatCurrency(current.totalRevenue)}
        variation={revenueVariation}
        tooltip="Receita total aprovada no período"
      />
      <MetricCard
        icon={<ShoppingCart className="h-4 w-4" />}
        label="Compras"
        value={formatNumber(current.totalOrders)}
        variation={ordersVariation}
        tooltip="Total de pedidos pagos"
      />
      <MetricCard
        icon={<Target className="h-4 w-4" />}
        label="Investimento"
        value={formatCurrency(current.totalSpend)}
        variation={spendVariation}
        inverted
        tooltip="Investimento total em mídia paga (Meta + Google + TikTok)"
      />
      <MetricCard
        icon={<TrendingUp className="h-4 w-4" />}
        label="ROAS"
        value={`${current.avgRoas.toFixed(2)}x`}
        variation={roasVariation}
        tooltip="Return on Ad Spend = Vendas / Investimento"
      />
      <MetricCard
        icon={<Percent className="h-4 w-4" />}
        label="Margem Ads %"
        value={`${current.avgMargin.toFixed(1)}%`}
        variation={marginVariation}
        inverted
        tooltip="Investimento / Vendas × 100 (quanto menor, melhor)"
      />
      {sessionsTotal !== undefined && conversionRateTotal !== undefined ? (
        <MetricCard
          icon={<MousePointer className="h-4 w-4" />}
          label="CVR"
          value={`${conversionRateTotal.toFixed(2)}%`}
          tooltip={`${formatNumber(sessionsTotal)} sessões • Taxa de conversão = Compras / Sessões`}
        />
      ) : (
        <MetricCard
          icon={<Users className="h-4 w-4" />}
          label="Novos Clientes"
          value={formatNumber(current.totalNewCustomers)}
          tooltip="Clientes com primeira compra no período"
        />
      )}
    </div>
  );
}
