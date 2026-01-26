import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ProductItem } from "@/hooks/useSalesAnalysis";

interface SalesProductTablesProps {
  topProductsByQty: ProductItem[];
  topProductsByTicket: ProductItem[];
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

export function SalesProductTables({
  topProductsByQty,
  topProductsByTicket,
  isLoading,
}: SalesProductTablesProps) {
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
      {/* Top Products by Quantity */}
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Produtos - Top Quantidade</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border/50 hover:bg-transparent">
                  <TableHead className="text-xs font-medium text-muted-foreground">Produto</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">Qtd</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">Valor</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">Ticket</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topProductsByQty.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                      Sem dados disponíveis
                    </TableCell>
                  </TableRow>
                ) : (
                  topProductsByQty.slice(0, 5).map((product, index) => (
                    <TableRow key={index} className="border-border/50">
                      <TableCell className="text-sm max-w-[200px] truncate" title={product.name}>
                        {product.name}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatNumber(product.qty)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatCurrency(product.revenue)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatCurrency(product.ticket)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Top Products by Ticket */}
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Produtos - Maior Ticket</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border/50 hover:bg-transparent">
                  <TableHead className="text-xs font-medium text-muted-foreground">Produto</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">Preço Un.</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">Qtd</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">Faturamento</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topProductsByTicket.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                      Sem dados disponíveis
                    </TableCell>
                  </TableRow>
                ) : (
                  topProductsByTicket.slice(0, 5).map((product, index) => (
                    <TableRow key={index} className="border-border/50">
                      <TableCell className="text-sm max-w-[200px] truncate" title={product.name}>
                        {product.name}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatCurrency(product.ticket)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatNumber(product.qty)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatCurrency(product.revenue)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
