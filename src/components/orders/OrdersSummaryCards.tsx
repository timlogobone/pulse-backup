import { Card, CardContent } from "@/components/ui/card";
import { ShoppingBag, CreditCard, TrendingUp, Percent, Truck, Receipt, Gift, Tag, Ticket } from "lucide-react";
import { OrdersSummary } from "@/hooks/useOrders";

interface OrdersSummaryCardsProps {
  summary: OrdersSummary;
  isLoading: boolean;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function OrdersSummaryCards({ summary, isLoading }: OrdersSummaryCardsProps) {
  const approvalRate = summary.totalCaptured > 0
    ? ((summary.totalPaid / summary.totalCaptured) * 100).toFixed(1)
    : "0.0";

  const primaryCards = [
    {
      label: "Pedidos Captados",
      value: summary.totalCaptured.toLocaleString("pt-BR"),
      icon: ShoppingBag,
      description: "Total de pedidos realizados",
    },
    {
      label: "Pedidos Faturados",
      value: summary.totalPaid.toLocaleString("pt-BR"),
      icon: CreditCard,
      description: "Pedidos pagos/confirmados",
    },
    {
      label: "% Aprovação",
      value: `${approvalRate}%`,
      icon: Percent,
      description: "Faturados / Captados",
    },
    {
      label: "Frete Grátis",
      value: summary.freeShippingCount.toLocaleString("pt-BR"),
      icon: Gift,
      description: "Pedidos sem frete",
    },
    {
      label: "Total Desconto",
      value: formatCurrency(summary.totalDiscount),
      icon: Tag,
      description: "Soma de todos os descontos",
    },
    {
      label: "% Desconto / Receita",
      value: `${summary.discountPct.toFixed(2)}%`,
      icon: Percent,
      description: "Desconto em relação à receita",
    },
    {
      label: "Pedidos c/ Cupom",
      value: (summary.ordersWithCoupon ?? 0).toLocaleString("pt-BR"),
      icon: Ticket,
      description: "Pedidos que usaram cupom",
    },
  ];

  const secondaryCards = [
    {
      label: "Receita Captada",
      value: formatCurrency(summary.revenueCaptured),
      icon: TrendingUp,
      description: "Valor total dos produtos",
    },
    {
      label: "Receita Faturada",
      value: formatCurrency(summary.revenuePaid),
      icon: CreditCard,
      description: "Produtos pagos/confirmados",
    },
    {
      label: "Total Frete",
      value: formatCurrency(summary.totalShipping),
      icon: Truck,
      description: "Soma de todos os fretes",
    },
    {
      label: "Total Taxas",
      value: formatCurrency(summary.totalFees),
      icon: Receipt,
      description: "Total - Produtos - Frete",
    },
  ];

  return (
    <div className="space-y-4 mb-6">
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
        {primaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="bg-card/50 border-border">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-2 mb-2">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">{card.label}</span>
                </div>
                <div className="text-2xl font-bold tabular-nums">
                  {isLoading ? "-" : card.value}
                </div>
                <p className="text-xs text-muted-foreground mt-1">{card.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {secondaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="bg-card/50 border-border">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-2 mb-2">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">{card.label}</span>
                </div>
                <div className="text-2xl font-bold tabular-nums">
                  {isLoading ? "-" : card.value}
                </div>
                <p className="text-xs text-muted-foreground mt-1">{card.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
