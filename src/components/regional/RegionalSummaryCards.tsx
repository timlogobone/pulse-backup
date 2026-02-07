import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { RegionalPerformanceComparison } from "@/hooks/useRegionalAdsPerformance";

interface RegionalSummaryCardsProps {
  comparison: RegionalPerformanceComparison | null;
}

function formatCurrency(value: number): string {
  if (value >= 1000000) {
    return `R$ ${(value / 1000000).toFixed(1)}M`;
  }
  if (value >= 1000) {
    return `R$ ${(value / 1000).toFixed(1)}K`;
  }
  return `R$ ${value.toFixed(0)}`;
}

function formatNumber(value: number): string {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}K`;
  }
  return value.toFixed(0);
}

function calculateVariation(current: number, previous: number): number {
  if (previous === 0) return 0;
  return ((current - previous) / previous) * 100;
}

interface MetricCardProps {
  label: string;
  value: string;
  variation?: number;
  inverted?: boolean; // For metrics where lower is better (e.g., CAC)
}

function MetricCard({ label, value, variation, inverted = false }: MetricCardProps) {
  const hasVariation = variation !== undefined && variation !== 0;
  const isPositive = inverted ? variation! < 0 : variation! > 0;
  
  return (
    <Card className="bg-card/50 border-border/50">
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground mb-1">{label}</p>
        <p className="text-xl font-bold">{value}</p>
        {hasVariation && (
          <div className={cn(
            "flex items-center gap-1 text-xs mt-1",
            isPositive ? "text-emerald-400" : "text-red-400"
          )}>
            {isPositive ? (
              <TrendingUp className="h-3 w-3" />
            ) : (
              <TrendingDown className="h-3 w-3" />
            )}
            <span>{Math.abs(variation!).toFixed(1)}%</span>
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
}

export function RegionalSummaryCards({ comparison }: RegionalSummaryCardsProps) {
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
  const cacVariation = previous?.avgCac ? calculateVariation(current.avgCac, previous.avgCac) : undefined;

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      <MetricCard
        label="Vendas"
        value={formatCurrency(current.totalRevenue)}
        variation={revenueVariation}
      />
      <MetricCard
        label="Compras"
        value={formatNumber(current.totalOrders)}
        variation={ordersVariation}
      />
      <MetricCard
        label="Investimento"
        value={formatCurrency(current.totalSpend)}
        variation={spendVariation}
        inverted
      />
      <MetricCard
        label="ROAS"
        value={`${current.avgRoas.toFixed(2)}x`}
        variation={roasVariation}
      />
      <MetricCard
        label="Margem"
        value={`${current.avgMargin.toFixed(1)}%`}
        variation={marginVariation}
      />
      <MetricCard
        label="CAC Médio"
        value={formatCurrency(current.avgCac)}
        variation={cacVariation}
        inverted
      />
    </div>
  );
}
