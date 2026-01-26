import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { DailyTableData } from "@/hooks/useSalesAnalysis";

interface SalesDailyTableProps {
  dailyTableData: DailyTableData[];
  isLoading: boolean;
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

export function SalesDailyTable({ dailyTableData, isLoading }: SalesDailyTableProps) {
  // Calculate totals
  const totals = React.useMemo(() => {
    return dailyTableData.reduce(
      (acc, d) => ({
        paidOrders: acc.paidOrders + d.paidOrders,
        itemsRevenue: acc.itemsRevenue + d.itemsRevenue,
        billedRevenue: acc.billedRevenue + d.billedRevenue,
        shippingValue: acc.shippingValue + d.shippingValue,
        capturedRevenue: acc.capturedRevenue + d.capturedRevenue,
        createdOrders: acc.createdOrders + d.createdOrders,
      }),
      { paidOrders: 0, itemsRevenue: 0, billedRevenue: 0, shippingValue: 0, capturedRevenue: 0, createdOrders: 0 }
    );
  }, [dailyTableData]);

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

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">Vendas por dia</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-card z-10">
              <TableRow className="border-border/50 hover:bg-transparent">
                <TableHead className="text-xs font-medium text-muted-foreground">Data</TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground text-right">Qtd Pedidos (Pagos)</TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground text-right">Lucro Bruto (Pagos)</TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground text-right">Faturamento (Pagos)</TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground text-right">Valor de Frete</TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground text-right">Receita Captada</TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground text-right">Qtd Pedidos (Criados)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {dailyTableData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    Sem dados disponíveis
                  </TableCell>
                </TableRow>
              ) : (
                <>
                  {dailyTableData.map((day, index) => (
                    <TableRow key={index} className="border-border/50">
                      <TableCell className="text-sm font-medium">
                        {format(parseISO(day.date), "dd/MM/yyyy", { locale: ptBR })}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatNumber(day.paidOrders)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatCurrency(day.itemsRevenue)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatCurrency(day.billedRevenue)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatCurrency(day.shippingValue)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatCurrency(day.capturedRevenue)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatNumber(day.createdOrders)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {/* Totals row */}
                  <TableRow className="border-border/50 bg-muted/30 font-medium sticky bottom-0">
                    <TableCell className="text-sm font-semibold">Totais</TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatNumber(totals.paidOrders)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatCurrency(totals.itemsRevenue)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatCurrency(totals.billedRevenue)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatCurrency(totals.shippingValue)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatCurrency(totals.capturedRevenue)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatNumber(totals.createdOrders)}
                    </TableCell>
                  </TableRow>
                </>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
