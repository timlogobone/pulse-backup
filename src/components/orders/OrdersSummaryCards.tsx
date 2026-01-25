import { Card, CardContent } from "@/components/ui/card";
import { ShoppingBag, CreditCard, TrendingUp, Percent } from "lucide-react";
import { OrdersSummary } from "@/hooks/useOrders";

interface OrdersSummaryCardsProps {
  summary: OrdersSummary;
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

export function OrdersSummaryCards({ summary, isLoading }: OrdersSummaryCardsProps) {
  const approvalRate = summary.totalCaptured > 0
    ? ((summary.totalPaid / summary.totalCaptured) * 100).toFixed(1)
    : "0.0";

  const cards = [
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
      label: "Receita Captada",
      value: formatCurrency(summary.revenueCaptured),
      icon: TrendingUp,
      description: "Valor total dos produtos",
    },
    {
      label: "% Aprovação",
      value: `${approvalRate}%`,
      icon: Percent,
      description: "Faturados / Captados",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.label} className="bg-card/50 border-border">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-2 mb-2">
                <Icon className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">{card.label}</span>
              </div>
              <div className="text-2xl font-bold">
                {isLoading ? "-" : card.value}
              </div>
              <p className="text-xs text-muted-foreground mt-1">{card.description}</p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
