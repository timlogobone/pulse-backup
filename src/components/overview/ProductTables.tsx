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
import { Package, Tag, UserPlus, Users } from "lucide-react";
import { ProductABCChart } from "./ProductABCChart";

interface ProductTablesProps {
  data: ProductAnalysisData | undefined;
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

function ProductTable({ 
  products = [], 
  title, 
  icon: Icon,
  emptyMessage 
}: { 
  products: ProductItem[] | undefined; 
  title: string; 
  icon: React.ComponentType<{ className?: string }>;
  emptyMessage: string;
}) {
  const safeProducts = products || [];
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium flex items-center gap-2">
          <Icon className="h-4 w-4" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="max-h-72 overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="sticky top-0 bg-card">Produto</TableHead>
                <TableHead className="text-center sticky top-0 bg-card">Qtd</TableHead>
                <TableHead className="text-right sticky top-0 bg-card">Ticket</TableHead>
                <TableHead className="text-right sticky top-0 bg-card">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {safeProducts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground">
                    {emptyMessage}
                  </TableCell>
                </TableRow>
              ) : (
                safeProducts.map((product, index) => (
                  <TableRow key={`${product.name}-${index}`}>
                    <TableCell className="truncate max-w-[200px] text-xs">
                      {product.name}
                    </TableCell>
                    <TableCell className="text-center tabular-nums text-xs">
                      {product.quantity}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-xs">
                      {formatCurrency(product.avgPrice)}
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
  );
}

export function ProductTables({ data, isLoading }: ProductTablesProps) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  // Prepare ABC data from top products
  const abcProducts = data.topProducts.map(p => ({
    product_name: p.name,
    revenue: p.totalValue,
    quantity: p.quantity,
  }));

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Análise de Produtos</h3>
      
      {/* First row: ABC Curve + All Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ProductABCChart products={abcProducts} isLoading={false} />
        
        <ProductTable 
          products={data.topProducts} 
          title="Top Produtos por Receita" 
          icon={Package}
          emptyMessage="Sem dados de produtos"
        />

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
                    <TableHead className="text-center sticky top-0 bg-card">Média/Cliente</TableHead>
                    <TableHead className="text-right sticky top-0 bg-card">Desconto</TableHead>
                    <TableHead className="text-right sticky top-0 bg-card">Receita</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data.couponPerformance || []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground">
                        Sem dados de cupons
                      </TableCell>
                    </TableRow>
                  ) : (
                    (data.couponPerformance || []).map((coupon, index) => (
                      <TableRow key={`${coupon.code}-${index}`}>
                        <TableCell className="font-mono text-xs uppercase">
                          {coupon.code}
                        </TableCell>
                        <TableCell className="text-center tabular-nums text-xs">
                          {coupon.ordersCount}
                        </TableCell>
                        <TableCell className="text-center tabular-nums text-xs">
                          {coupon.avgOrdersPerCustomer.toFixed(1)}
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

      {/* Second row: Acquisition + Retention Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ProductTable 
          products={data.acquisitionProducts} 
          title="Produtos Aquisição (Novos Clientes)" 
          icon={UserPlus}
          emptyMessage="Sem dados de produtos de novos clientes"
        />
        <ProductTable 
          products={data.retentionProducts} 
          title="Produtos Recorrência" 
          icon={Users}
          emptyMessage="Sem dados de produtos de clientes recorrentes"
        />
      </div>
    </div>
  );
}
