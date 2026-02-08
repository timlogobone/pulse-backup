import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DollarSign, Percent, TrendingDown, Receipt, CreditCard, Wallet, HelpCircle } from "lucide-react";
import { FeesTotals } from "@/hooks/usePaymentFees";
import { getFeeImpactBadge } from "@/lib/feesConstants";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface FeesKPICardsProps {
  totals: FeesTotals | undefined;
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

function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`;
}

const CARD_TOOLTIPS: Record<string, string> = {
  "Receita Faturada": "Soma do subtotal dos pedidos faturados (enviados/entregues) no período. Exclui frete e descontos.",
  "Taxas Estimadas": "Total de taxas de gateway estimadas com base nas regras configuradas por método de pagamento e parcelas.",
  "% da Receita": "Proporção das taxas em relação à receita faturada. Quanto menor, melhor para sua margem.",
  "Lojista Paga": "Taxas absorvidas pelo lojista conforme configuração de absorption_mode.",
  "Cliente Paga": "Juros (acréscimos) repassados ao cliente em compras parceladas.",
  "Taxa/Pedido": "Média de taxa por pedido = Taxas Estimadas ÷ Quantidade de Pedidos.",
};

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
      description: `${totals.ordersTotal.toLocaleString('pt-BR')} pedidos`,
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
    <TooltipProvider>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
        {cards.map((card, i) => {
          const Icon = card.icon;
          const tooltipText = CARD_TOOLTIPS[card.title];
          return (
            <Card key={i} className={card.highlight ? "border-destructive/50" : ""}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground">{card.title}</span>
                    {tooltipText && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <HelpCircle className="h-3 w-3 text-muted-foreground/60 cursor-help" />
                        </TooltipTrigger>
                        <TooltipContent side="top" className="max-w-[220px]">
                          <p className="text-xs">{tooltipText}</p>
                        </TooltipContent>
                      </Tooltip>
                    )}
                  </div>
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
    </TooltipProvider>
  );
}
