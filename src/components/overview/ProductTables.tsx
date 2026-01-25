import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ProductAnalysisData, ProductItem, CouponItem } from "@/hooks/useProductAnalysis";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, Tag } from "lucide-react";

interface ProductTablesProps {
  data: ProductAnalysisData | undefined;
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

export function ProductTables({ data, isLoading }: ProductTablesProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Skeleton className="h-80" />
        <Skeleton className="h-80" />
      </div>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Análise de Produtos</h3>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top Products Table */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <Package className="h-4 w-4" />
              Produtos Mais Vendidos
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-72 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="sticky top-0 bg-card">Produto</TableHead>
                    <TableHead className="text-center sticky top-0 bg-card">Qtd</TableHead>
                    <TableHead className="text-right sticky top-0 bg-card">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.topProducts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground">
                        Sem dados de produtos
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.topProducts.map((product, index) => (
                      <TableRow key={`${product.name}-${index}`}>
                        <TableCell className="truncate max-w-[200px] text-xs">
                          {product.name}
                        </TableCell>
                        <TableCell className="text-center tabular-nums text-xs">
                          {product.quantity}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-xs">
                          {formatCurrency(product.totalValue)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Coupon Performance Table */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <Tag className="h-4 w-4" />
              Desempenho de Cupons
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-72 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="sticky top-0 bg-card">Cupom</TableHead>
                    <TableHead className="text-center sticky top-0 bg-card">Pedidos</TableHead>
                    <TableHead className="text-right sticky top-0 bg-card">Desconto</TableHead>
                    <TableHead className="text-right sticky top-0 bg-card">Receita</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.couponPerformance.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground">
                        Sem dados de cupons
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.couponPerformance.map((coupon, index) => (
                      <TableRow key={`${coupon.code}-${index}`}>
                        <TableCell className="font-mono text-xs uppercase">
                          {coupon.code}
                        </TableCell>
                        <TableCell className="text-center tabular-nums text-xs">
                          {coupon.ordersCount}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-xs text-destructive">
                          -{formatCurrency(coupon.totalDiscount)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-xs">
                          {formatCurrency(coupon.totalRevenue)}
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
    </div>
  );
}
