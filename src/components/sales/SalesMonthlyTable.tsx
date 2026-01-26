import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MonthlySalesData } from "@/hooks/useSalesAnalysis";

interface SalesMonthlyTableProps {
  data: MonthlySalesData[];
  isLoading: boolean;
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(value);
};

const formatNumber = (value: number, decimals = 0) => {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
};

const formatPercent = (value: number) => {
  return `${value.toFixed(1)}%`;
};

export function SalesMonthlyTable({ data, isLoading }: SalesMonthlyTableProps) {
  if (isLoading) {
    return (
      <Card className="bg-card/50">
        <CardHeader className="pb-2">
          <Skeleton className="h-5 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[400px] w-full" />
        </CardContent>
      </Card>
    );
  }

  // Filter to show only last 12 months with data
  const filteredData = data.filter(d => d.ordersCount > 0).slice(-12);

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">Vendas por mês</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border/50 hover:bg-transparent">
                <TableHead className="text-xs font-medium text-muted-foreground sticky left-0 bg-card/50 z-10">Mês</TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground text-right whitespace-nowrap">Qtd Produtos</TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground text-right whitespace-nowrap">Média Prod/Pedido</TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground text-right whitespace-nowrap">N° Pedidos</TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground text-right whitespace-nowrap">% c/ Cupom</TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground text-right whitespace-nowrap">Venda Bruta</TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground text-right whitespace-nowrap">Ticket Médio</TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground text-right whitespace-nowrap">AOV</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                    Sem dados disponíveis
                  </TableCell>
                </TableRow>
              ) : (
                filteredData.map((row, index) => (
                  <TableRow key={index} className="border-border/50">
                    <TableCell className="text-sm font-medium sticky left-0 bg-card/50 z-10 capitalize">
                      {row.monthLabel}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums">
                      {formatNumber(row.ordersProducts)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums">
                      {formatNumber(row.avgProductsPerOrder, 1)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums">
                      {formatNumber(row.ordersCount)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums">
                      {formatPercent(row.couponPercentage)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums">
                      {formatCurrency(row.grossRevenue)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums">
                      {formatCurrency(row.avgTicket)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums">
                      {formatCurrency(row.aov)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
