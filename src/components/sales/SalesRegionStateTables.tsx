import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RegionItem, StateItem } from "@/hooks/useSalesAnalysis";

interface SalesRegionStateTablesProps {
  byRegion: RegionItem[];
  byStateDetailed: StateItem[];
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

export function SalesRegionStateTables({
  byRegion,
  byStateDetailed,
  isLoading,
}: SalesRegionStateTablesProps) {
  // Calculate totals
  const regionTotals = React.useMemo(() => {
    return byRegion.reduce(
      (acc, r) => ({
        revenue: acc.revenue + r.revenue,
        orders: acc.orders + r.orders,
        shipping: acc.shipping + r.avgShipping * r.orders,
      }),
      { revenue: 0, orders: 0, shipping: 0 }
    );
  }, [byRegion]);

  const stateTotals = React.useMemo(() => {
    return byStateDetailed.reduce(
      (acc, s) => ({
        revenue: acc.revenue + s.revenue,
        orders: acc.orders + s.orders,
        shipping: acc.shipping + s.avgShipping * s.orders,
        totalRevenue: acc.totalRevenue + s.totalRevenue,
      }),
      { revenue: 0, orders: 0, shipping: 0, totalRevenue: 0 }
    );
  }, [byStateDetailed]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-card/50">
          <CardHeader className="pb-2">
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[300px] w-full" />
          </CardContent>
        </Card>
        <Card className="bg-card/50">
          <CardHeader className="pb-2">
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[300px] w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Sales by Region */}
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Vendas por Região</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto max-h-[350px] overflow-y-auto">
            <Table>
              <TableHeader className="sticky top-0 bg-card z-10">
                <TableRow className="border-border/50 hover:bg-transparent">
                  <TableHead className="text-xs font-medium text-muted-foreground">Região</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">Lucro Bruto (Pagos)</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">Qtd Pedidos</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">Frete Médio</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {byRegion.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                      Sem dados disponíveis
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {byRegion.map((region, index) => (
                      <TableRow key={index} className="border-border/50">
                        <TableCell className="text-sm font-medium">{region.region}</TableCell>
                        <TableCell className="text-sm text-right tabular-nums">
                          {formatCurrency(region.revenue)}
                        </TableCell>
                        <TableCell className="text-sm text-right tabular-nums">
                          {formatNumber(region.orders)}
                        </TableCell>
                        <TableCell className="text-sm text-right tabular-nums">
                          {formatCurrency(region.avgShipping)}
                        </TableCell>
                      </TableRow>
                    ))}
                    {/* Totals row */}
                    <TableRow className="border-border/50 bg-muted/30 font-medium">
                      <TableCell className="text-sm font-semibold">Totais</TableCell>
                      <TableCell className="text-sm text-right tabular-nums font-semibold">
                        {formatCurrency(regionTotals.revenue)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums font-semibold">
                        {formatNumber(regionTotals.orders)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums font-semibold">
                        {formatCurrency(regionTotals.orders > 0 ? regionTotals.shipping / regionTotals.orders : 0)}
                      </TableCell>
                    </TableRow>
                  </>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Sales by State */}
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Vendas por Estado</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto max-h-[350px] overflow-y-auto">
            <Table>
              <TableHeader className="sticky top-0 bg-card z-10">
                <TableRow className="border-border/50 hover:bg-transparent">
                  <TableHead className="text-xs font-medium text-muted-foreground">Estado</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">Lucro Bruto</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">Qtd Pedidos</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">Frete Médio</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">Faturamento</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {byStateDetailed.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                      Sem dados disponíveis
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {byStateDetailed.map((state, index) => (
                      <TableRow key={index} className="border-border/50">
                        <TableCell className="text-sm font-medium">{state.state}</TableCell>
                        <TableCell className="text-sm text-right tabular-nums">
                          {formatCurrency(state.revenue)}
                        </TableCell>
                        <TableCell className="text-sm text-right tabular-nums">
                          {formatNumber(state.orders)}
                        </TableCell>
                        <TableCell className="text-sm text-right tabular-nums">
                          {formatCurrency(state.avgShipping)}
                        </TableCell>
                        <TableCell className="text-sm text-right tabular-nums">
                          {formatCurrency(state.totalRevenue)}
                        </TableCell>
                      </TableRow>
                    ))}
                    {/* Totals row */}
                    <TableRow className="border-border/50 bg-muted/30 font-medium">
                      <TableCell className="text-sm font-semibold">Totais</TableCell>
                      <TableCell className="text-sm text-right tabular-nums font-semibold">
                        {formatCurrency(stateTotals.revenue)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums font-semibold">
                        {formatNumber(stateTotals.orders)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums font-semibold">
                        {formatCurrency(stateTotals.orders > 0 ? stateTotals.shipping / stateTotals.orders : 0)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums font-semibold">
                        {formatCurrency(stateTotals.totalRevenue)}
                      </TableCell>
                    </TableRow>
                  </>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
