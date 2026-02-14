import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { VariationBadge } from "@/components/shared/VariationBadge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  TrendingUp,
  BarChart3,
  ShoppingCart,
  Receipt,
  Target,
  Store,
  Building2,
  Info,
} from "lucide-react";
import { formatCurrency, formatNumber } from "@/lib/constants";
import type { OrgConsolidated } from "@/hooks/useOrgAccountsRanking";

interface OrgKPICardsProps {
  consolidated: OrgConsolidated;
  totalAccounts: number;
  totalMembers: number;
  isAgency: boolean;
  isLoading: boolean;
  periodLabel: string;
}

export function OrgKPICards({
  consolidated,
  totalAccounts,
  totalMembers,
  isAgency,
  isLoading,
  periodLabel,
}: OrgKPICardsProps) {
  const cards = [
    {
      title: isAgency ? "Receita Total (Clientes)" : "Receita Total",
      value: formatCurrency(consolidated.totalRevenue),
      icon: <TrendingUp className="h-4 w-4 text-muted-foreground" />,
      current: consolidated.totalRevenue,
      previous: consolidated.prevTotalRevenue,
      sub: periodLabel,
      tooltip: "Soma da receita faturada (pedidos pagos) de todas as contas no período selecionado.",
    },
    {
      title: "Investimento",
      value: formatCurrency(consolidated.totalSpend),
      icon: <Target className="h-4 w-4 text-muted-foreground" />,
      current: consolidated.totalSpend,
      previous: consolidated.prevTotalSpend,
      sub: periodLabel,
      tooltip: "Total investido em mídia paga (Meta Ads + Google Ads + TikTok Ads) no período.",
    },
    {
      title: "Pedidos",
      value: formatNumber(consolidated.totalOrders),
      icon: <ShoppingCart className="h-4 w-4 text-muted-foreground" />,
      current: consolidated.totalOrders,
      previous: consolidated.prevTotalOrders,
      sub: periodLabel,
      tooltip: "Total de pedidos pagos (faturados) em todas as contas no período.",
    },
    {
      title: "Ticket Médio",
      value: formatCurrency(consolidated.avgTicket),
      icon: <Receipt className="h-4 w-4 text-muted-foreground" />,
      current: consolidated.avgTicket,
      previous: consolidated.prevAvgTicket,
      sub: periodLabel,
      tooltip: "Valor médio por pedido: Receita Total ÷ Pedidos Pagos.",
    },
    {
      title: "ROAS Médio",
      value: `${consolidated.avgRoas.toFixed(1)}x`,
      icon: <BarChart3 className="h-4 w-4 text-muted-foreground" />,
      current: consolidated.avgRoas,
      previous: consolidated.prevAvgRoas,
      sub: "Consolidado",
      tooltip: "Return on Ad Spend: Receita Total ÷ Investimento em Mídia. Valores acima de 3x são considerados saudáveis.",
    },
    {
      title: isAgency ? "Clientes" : "Lojas Ativas",
      value: formatNumber(totalAccounts),
      icon: isAgency ? (
        <Building2 className="h-4 w-4 text-muted-foreground" />
      ) : (
        <Store className="h-4 w-4 text-muted-foreground" />
      ),
      current: null,
      previous: null,
      sub: `${formatNumber(totalMembers)} membros`,
      tooltip: isAgency
        ? "Número de clientes ativos na agência e total de membros com acesso."
        : "Número de lojas ativas e total de membros com acesso à organização.",
    },
  ];

  return (
    <TooltipProvider>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {cards.map((card) => (
          <Card key={card.title}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-1.5">
                {card.title}
                <Tooltip>
                  <TooltipTrigger>
                    <Info className="h-3 w-3 text-muted-foreground" />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-[220px] text-xs">
                    {card.tooltip}
                  </TooltipContent>
                </Tooltip>
              </CardTitle>
              {card.icon}
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                <>
                  <div className="text-2xl font-bold tabular-nums">{card.value}</div>
                  <div className="flex items-center justify-between mt-1">
                    <p className="text-xs text-muted-foreground">{card.sub}</p>
                    {card.current !== null && card.previous !== null && (
                      <VariationBadge current={card.current} previous={card.previous} />
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </TooltipProvider>
  );
}
