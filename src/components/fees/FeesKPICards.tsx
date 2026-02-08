import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DollarSign, Percent, TrendingDown, Receipt, CreditCard, Wallet } from "lucide-react";
import { FeesTotals } from "@/hooks/usePaymentFees";
import { getFeeImpactBadge } from "@/lib/feesConstants";
import { Badge } from "@/components/ui/badge";

interface FeesKPICardsProps {
  totals: FeesTotals | undefined;
  isLoading: boolean;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`;
}

export function FeesKPICards({ totals, isLoading }: FeesKPICardsProps) {
  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <Skeleton className="h-4 w-20 mb-2" />
              <Skeleton className="h-8 w-24" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!totals) return null;

  const feeImpact = getFeeImpactBadge(totals.feesPctOfRevenue);

  const cards = [
    {
      title: "Receita Faturada",
      value: formatCurrency(totals.revenueTotal),
      icon: DollarSign,
      description: `${totals.ordersTotal} pedidos`,
    },
    {
      title: "Taxas Estimadas",
      value: formatCurrency(totals.feesTotal),
      icon: Receipt,
      description: "Total pago aos gateways",
      highlight: true,
    },
    {
      title: "% da Receita",
      value: formatPercent(totals.feesPctOfRevenue),
      icon: Percent,
      badge: feeImpact,
    },
    {
      title: "Lojista Paga",
      value: formatCurrency(totals.merchantPaidFees),
      icon: Wallet,
      description: "Taxas absorvidas",
    },
    {
      title: "Cliente Paga",
      value: formatCurrency(totals.customerPaidFees),
      icon: CreditCard,
      description: "Juros repassados",
    },
    {
      title: "Taxa/Pedido",
      value: formatCurrency(totals.feePerOrderAvg),
      icon: TrendingDown,
      description: "Média por pedido",
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
      {cards.map((card, i) => {
        const Icon = card.icon;
        return (
          <Card key={i} className={card.highlight ? "border-destructive/50" : ""}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground">{card.title}</span>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold">{card.value}</span>
                {card.badge && (
                  <Badge variant={card.badge.variant} className="text-[10px]">
                    {card.badge.label}
                  </Badge>
                )}
              </div>
              {card.description && (
                <p className="text-xs text-muted-foreground mt-1">{card.description}</p>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
