import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DollarSign, ShoppingCart, Package, Receipt, Clock, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

interface SalesSummaryCardsProps {
  totalRevenue: number;
  totalOrders: number;
  totalProducts: number;
  avgTicket: number;
  pendingOrders: number;
  isLoading: boolean;
  comparisonData?: {
    current: { revenue: number; orders: number; ticket: number };
    previous: { revenue: number; orders: number; ticket: number };
  };
  previousProducts?: number;
  previousPendingOrders?: number;
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(value);
};

const formatNumber = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 0,
  }).format(value);
};

function DeltaBadge({ current, previous }: { current: number; previous: number }) {
  if (!previous || previous === 0) return null;
  const delta = ((current - previous) / previous) * 100;
  if (!isFinite(delta) || isNaN(delta)) return null;
  
  const isPositive = delta > 0;
  const isNeutral = Math.abs(delta) < 0.5;
  const Icon = isNeutral ? Minus : isPositive ? TrendingUp : TrendingDown;
  
  return (
    <span className={cn(
      "inline-flex items-center gap-0.5 text-xs font-medium tabular-nums",
      isNeutral ? "text-muted-foreground" : isPositive ? "text-success" : "text-destructive"
    )}>
      <Icon className="h-3 w-3" />
      {isPositive ? "+" : ""}{delta.toFixed(1)}%
    </span>
  );
}

export function SalesSummaryCards({
  totalRevenue,
  totalOrders,
  totalProducts,
  avgTicket,
  pendingOrders,
  isLoading,
  comparisonData,
  previousProducts,
  previousPendingOrders,
}: SalesSummaryCardsProps) {
  const prev = comparisonData?.previous;
  
  const cards = [
    {
      title: "Faturamento",
      value: formatCurrency(totalRevenue),
      icon: DollarSign,
      iconClass: "text-chart-1 bg-chart-1/10",
      prevValue: prev?.revenue,
      currentValue: totalRevenue,
    },
    {
      title: "Pedidos",
      value: formatNumber(totalOrders),
      icon: ShoppingCart,
      iconClass: "text-chart-2 bg-chart-2/10",
      prevValue: prev?.orders,
      currentValue: totalOrders,
    },
    {
      title: "Produtos Vendidos",
      value: formatNumber(totalProducts),
      icon: Package,
      iconClass: "text-chart-3 bg-chart-3/10",
      prevValue: previousProducts,
      currentValue: totalProducts,
    },
    {
      title: "Ticket Médio",
      value: formatCurrency(avgTicket),
      icon: Receipt,
      iconClass: "text-chart-4 bg-chart-4/10",
      prevValue: prev?.ticket,
      currentValue: avgTicket,
    },
    {
      title: "Pedidos Pendentes",
      value: formatNumber(pendingOrders),
      icon: Clock,
      iconClass: "text-chart-5 bg-chart-5/10",
      prevValue: previousPendingOrders,
      currentValue: pendingOrders,
    },
  ];

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {cards.map((_, i) => (
          <Card key={i} className="bg-card/50">
            <CardContent className="p-4">
              <Skeleton className="h-4 w-24 mb-2" />
              <Skeleton className="h-8 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
      {cards.map((card, index) => (
        <Card key={index} className="bg-card/50 border-border/50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted-foreground">{card.title}</span>
              <div className={cn("p-2 rounded-lg", card.iconClass)}>
                <card.icon className="h-4 w-4" />
              </div>
            </div>
            <p className="text-2xl font-semibold tabular-nums">{card.value}</p>
            {card.prevValue !== undefined && (
              <div className="mt-1">
                <DeltaBadge current={card.currentValue} previous={card.prevValue} />
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
