import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreditCard, Wallet, TrendingUp, AlertTriangle } from "lucide-react";
import { PaymentSummary, InstallmentSummary } from "@/hooks/usePaymentFees";

interface FeesBreakdownSummaryProps {
  byPaymentMethod: PaymentSummary[];
  byInstallments: InstallmentSummary[];
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

export function FeesBreakdownSummary({ byPaymentMethod, byInstallments }: FeesBreakdownSummaryProps) {
  // Calculate summary data
  const totalRevenue = byPaymentMethod.reduce((sum, m) => sum + m.revenue, 0);
  
  const pixData = byPaymentMethod.filter(m => m.method === 'pix');
  const cardData = byPaymentMethod.filter(m => m.method === 'credit_card');
  
  const pixRevenue = pixData.reduce((sum, m) => sum + m.revenue, 0);
  const cardRevenue = cardData.reduce((sum, m) => sum + m.revenue, 0);
  const pixShare = totalRevenue > 0 ? (pixRevenue / totalRevenue) * 100 : 0;
  const cardShare = totalRevenue > 0 ? (cardRevenue / totalRevenue) * 100 : 0;

  // Find most common installment
  const totalCardOrders = byInstallments.reduce((sum, i) => sum + i.ordersCount, 0);
  const mostCommonInstallment = byInstallments.length > 0 
    ? byInstallments.reduce((max, i) => i.ordersCount > max.ordersCount ? i : max)
    : null;
  const mostCommonShare = mostCommonInstallment && totalCardOrders > 0 
    ? (mostCommonInstallment.ordersCount / totalCardOrders) * 100 
    : 0;

  // Find most expensive installment (by fee %)
  const expensiveInstallment = byInstallments.length > 0
    ? byInstallments.reduce((max, i) => i.feesPct > max.feesPct ? i : max)
    : null;

  const cards = [
    {
      title: "Total PIX",
      value: formatCurrency(pixRevenue),
      subtitle: `${formatPercent(pixShare)} share`,
      icon: Wallet,
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      title: "Total Cartão",
      value: formatCurrency(cardRevenue),
      subtitle: `${formatPercent(cardShare)} share`,
      icon: CreditCard,
      color: "text-blue-600",
      bgColor: "bg-blue-50 dark:bg-blue-950/30",
    },
    {
      title: "Parcela mais comum",
      value: mostCommonInstallment ? `${mostCommonInstallment.installments}x` : "-",
      subtitle: mostCommonInstallment ? `${formatPercent(mostCommonShare)} dos pedidos cartão` : "Sem dados",
      icon: TrendingUp,
      color: "text-muted-foreground",
      bgColor: "bg-muted/50",
    },
    {
      title: "Parcela mais cara",
      value: expensiveInstallment ? `${expensiveInstallment.installments}x` : "-",
      subtitle: expensiveInstallment ? `${formatPercent(expensiveInstallment.feesPct)} de taxa média` : "Sem dados",
      icon: AlertTriangle,
      color: "text-destructive",
      bgColor: "bg-destructive/10",
    },
  ];

  return (
    <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
      {cards.map((card, i) => {
        const Icon = card.icon;
        return (
          <Card key={i} className={card.bgColor}>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <Icon className={`h-4 w-4 ${card.color}`} />
                <span className="text-xs font-medium text-muted-foreground">{card.title}</span>
              </div>
              <p className={`text-xl font-bold ${card.color}`}>{card.value}</p>
              <p className="text-xs text-muted-foreground mt-1">{card.subtitle}</p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
