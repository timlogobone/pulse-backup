import { Card, CardContent } from "@/components/ui/card";
import { ShoppingBag, CreditCard, TrendingUp, Percent, Truck, Receipt, Gift, Tag, Ticket, HelpCircle } from "lucide-react";
import { OrdersSummary } from "@/hooks/useOrders";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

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
      tooltip: "Quantidade total de pedidos criados no período, independente do status de pagamento.",
    },
    {
      label: "Pedidos Faturados",
      value: summary.totalPaid.toLocaleString("pt-BR"),
      icon: CreditCard,
      description: "Pedidos pagos/confirmados",
      tooltip: "Quantidade de pedidos que foram efetivamente pagos ou confirmados no período.",
    },
    {
      label: "% Aprovação",
      value: `${approvalRate}%`,
      icon: Percent,
      description: "Faturados / Captados",
      tooltip: "Taxa de conversão de pedidos captados para faturados. Calculado como: (Pedidos Faturados / Pedidos Captados) × 100.",
    },
    {
      label: "Frete Grátis",
      value: summary.freeShippingCount.toLocaleString("pt-BR"),
      icon: Gift,
      description: "Pedidos sem frete",
      tooltip: "Quantidade de pedidos em que o frete foi gratuito (valor de frete igual a zero).",
    },
    {
      label: "Total Desconto",
      value: formatCurrency(summary.totalDiscount),
      icon: Tag,
      description: "Soma de todos os descontos",
      tooltip: "Valor monetário total de descontos aplicados em todos os pedidos do período.",
    },
    {
      label: "% Desconto / Receita",
      value: `${summary.discountPct.toFixed(2)}%`,
      icon: Percent,
      description: "Desconto em relação à receita",
      tooltip: "Percentual do valor total de descontos em relação à receita captada. Calculado como: (Total Desconto / Receita Captada) × 100.",
    },
    {
      label: "Pedidos c/ Cupom",
      value: (summary.ordersWithCoupon ?? 0).toLocaleString("pt-BR"),
      icon: Ticket,
      description: "Pedidos que usaram cupom",
      tooltip: "Quantidade de pedidos em que um código de cupom promocional foi aplicado.",
    },
  ];

  const secondaryCards = [
    {
      label: "Receita Captada",
      value: formatCurrency(summary.revenueCaptured),
      icon: TrendingUp,
      description: "Valor total dos produtos",
      tooltip: "Valor monetário total de todos os pedidos captados no período, antes de descontos e taxas.",
    },
    {
      label: "Receita Faturada",
      value: formatCurrency(summary.revenuePaid),
      icon: CreditCard,
      description: "Produtos pagos/confirmados",
      tooltip: "Valor monetário dos pedidos que foram efetivamente pagos ou confirmados no período.",
    },
    {
      label: "Total Frete",
      value: formatCurrency(summary.totalShipping),
      icon: Truck,
      description: "Soma de todos os fretes",
      tooltip: "Valor monetário total cobrado em fretes de todos os pedidos do período.",
    },
    {
      label: "Total Taxas",
      value: formatCurrency(summary.totalFees),
      icon: Receipt,
      description: "Total - Produtos - Frete",
      tooltip: "Valor de taxas adicionais, calculado como: Total do Pedido - Subtotal dos Produtos - Frete.",
    },
  ];

  return (
    <TooltipProvider>
      <div className="space-y-4 mb-6">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
          {primaryCards.map((card) => {
            const Icon = card.icon;
            return (
              <Card key={card.label} className="bg-card/50 border-border">
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span className="text-sm text-muted-foreground truncate">{card.label}</span>
                    </div>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <HelpCircle className="h-3.5 w-3.5 text-muted-foreground/50 hover:text-muted-foreground cursor-help shrink-0" />
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-xs">
                        <p className="text-sm">{card.tooltip}</p>
                      </TooltipContent>
                    </Tooltip>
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
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span className="text-sm text-muted-foreground truncate">{card.label}</span>
                    </div>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <HelpCircle className="h-3.5 w-3.5 text-muted-foreground/50 hover:text-muted-foreground cursor-help shrink-0" />
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-xs">
                        <p className="text-sm">{card.tooltip}</p>
                      </TooltipContent>
                    </Tooltip>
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
    </TooltipProvider>
  );

}
