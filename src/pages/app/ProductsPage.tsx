import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { useProductAnalysis } from "@/hooks/useProductAnalysis";
import { useAccount } from "@/contexts/AccountContext";
import { ProductABCChart } from "@/components/overview/ProductABCChart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, UserPlus, Users, TrendingUp, TrendingDown } from "lucide-react";
import { subDays, subMonths, startOfMonth, endOfMonth, startOfYear } from "date-fns";

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function getDateRange(period: string) {
  const today = new Date();
  let startDate: Date;
  let endDate: Date = today;
  
  switch (period) {
    case "today":
      startDate = today;
      break;
    case "yesterday":
      startDate = subDays(today, 1);
      endDate = subDays(today, 1);
      break;
    case "7d":
    case "last7days":
      startDate = subDays(today, 6);
      break;
    case "14d":
    case "last14days":
      startDate = subDays(today, 13);
      break;
    case "current_month":
      startDate = startOfMonth(today);
      endDate = today;
      break;
    case "30d":
    case "last30days":
      startDate = subDays(today, 29);
      break;
    case "last6months":
      startDate = subMonths(today, 6);
      break;
    case "last12months":
    case "ytd":
      startDate = startOfYear(today);
      break;
    default:
      startDate = subDays(today, 29);
  }
  
  return { startDate, endDate };
}

interface ProductItem {
  name: string;
  quantity: number;
  avgPrice: number;
  totalValue: number;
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
    <Card className="glass-card">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium flex items-center gap-2">
          <Icon className="h-4 w-4 text-primary" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="max-h-80 overflow-y-auto">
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
                    <TableCell className="truncate max-w-[200px] text-sm">
                      {product.name}
                    </TableCell>
                    <TableCell className="text-center tabular-nums text-sm">
                      {product.quantity}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-sm">
                      {formatCurrency(product.avgPrice)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-sm font-medium">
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

export default function ProductsPage() {
  const { period } = useAccount();
  const { startDate, endDate } = getDateRange(period);
  const { data, isLoading } = useProductAnalysis(startDate, endDate);

  // Prepare ABC data from top products
  const abcProducts = (data?.topProducts || []).map(p => ({
    product_name: p.name,
    revenue: p.totalValue,
    quantity: p.quantity,
  }));

  // Calculate summary metrics
  const totalProducts = data?.topProducts?.length || 0;
  const totalRevenue = data?.topProducts?.reduce((sum, p) => sum + p.totalValue, 0) || 0;
  const totalQuantity = data?.topProducts?.reduce((sum, p) => sum + p.quantity, 0) || 0;
  const avgTicket = totalQuantity > 0 ? totalRevenue / totalQuantity : 0;

  return (
    <AppLayout>
      <PageHeader
        title="Análise de Produtos"
        description="Curva ABC, produtos de aquisição e recorrência"
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card className="glass-card">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-foreground/60 text-sm mb-1">
              <Package className="h-4 w-4" />
              SKUs Ativos
            </div>
            {isLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <p className="text-2xl font-bold tabular-nums">{totalProducts}</p>
            )}
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-foreground/60 text-sm mb-1">
              <TrendingUp className="h-4 w-4" />
              Receita Total
            </div>
            {isLoading ? (
              <Skeleton className="h-8 w-28" />
            ) : (
              <p className="text-2xl font-bold tabular-nums">{formatCurrency(totalRevenue)}</p>
            )}
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-foreground/60 text-sm mb-1">
              <Package className="h-4 w-4" />
              Unidades Vendidas
            </div>
            {isLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <p className="text-2xl font-bold tabular-nums">{totalQuantity.toLocaleString("pt-BR")}</p>
            )}
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-foreground/60 text-sm mb-1">
              <TrendingDown className="h-4 w-4" />
              Ticket Médio
            </div>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <p className="text-2xl font-bold tabular-nums">{formatCurrency(avgTicket)}</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ABC Curve - Full Width */}
      <section className="mb-6">
        <ProductABCChart products={abcProducts} isLoading={isLoading} />
      </section>

      {/* Product Tables Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ProductTable 
          products={data?.topProducts} 
          title="Top Produtos por Receita" 
          icon={Package}
          emptyMessage="Sem dados de produtos"
        />
        
        <ProductTable 
          products={data?.acquisitionProducts} 
          title="Produtos Aquisição (1ª Compra)" 
          icon={UserPlus}
          emptyMessage="Sem dados de produtos de novos clientes"
        />

        <ProductTable 
          products={data?.retentionProducts} 
          title="Produtos Recorrência (2ª+ Compra)" 
          icon={Users}
          emptyMessage="Sem dados de produtos de clientes recorrentes"
        />
      </section>
    </AppLayout>
  );
}
