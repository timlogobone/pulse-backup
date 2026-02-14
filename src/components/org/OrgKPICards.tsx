import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { VariationBadge } from "@/components/shared/VariationBadge";
import {
  TrendingUp,
  BarChart3,
  ShoppingCart,
  Receipt,
  Target,
  Store,
  Building2,
} from "lucide-react";
import { formatCurrency, formatNumber } from "@/lib/constants";
import type { OrgConsolidated } from "@/hooks/useOrgAccountsRanking";

interface OrgKPICardsProps {
  consolidated: OrgConsolidated;
  totalAccounts: number;
  totalMembers: number;
  isAgency: boolean;
  isLoading: boolean;
}

export function OrgKPICards({
  consolidated,
  totalAccounts,
  totalMembers,
  isAgency,
  isLoading,
}: OrgKPICardsProps) {
  const cards = [
    {
      title: isAgency ? "Receita Total (Clientes)" : "Receita Total",
      value: formatCurrency(consolidated.totalRevenue),
      icon: <TrendingUp className="h-4 w-4 text-muted-foreground" />,
      current: consolidated.totalRevenue,
      previous: consolidated.prevTotalRevenue,
      sub: "Últimos 30 dias",
    },
    {
      title: "Investimento",
      value: formatCurrency(consolidated.totalSpend),
      icon: <Target className="h-4 w-4 text-muted-foreground" />,
      current: consolidated.totalSpend,
      previous: consolidated.prevTotalSpend,
      sub: "Últimos 30 dias",
    },
    {
      title: "Pedidos",
      value: formatNumber(consolidated.totalOrders),
      icon: <ShoppingCart className="h-4 w-4 text-muted-foreground" />,
      current: consolidated.totalOrders,
      previous: consolidated.prevTotalOrders,
      sub: "Últimos 30 dias",
    },
    {
      title: "Ticket Médio",
      value: formatCurrency(consolidated.avgTicket),
      icon: <Receipt className="h-4 w-4 text-muted-foreground" />,
      current: consolidated.avgTicket,
      previous: consolidated.prevAvgTicket,
      sub: "Últimos 30 dias",
    },
    {
      title: "ROAS Médio",
      value: `${consolidated.avgRoas.toFixed(1)}x`,
      icon: <BarChart3 className="h-4 w-4 text-muted-foreground" />,
      current: consolidated.avgRoas,
      previous: consolidated.prevAvgRoas,
      sub: "Média consolidada",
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
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => (
        <Card key={card.title}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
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
  );
}
