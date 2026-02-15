import React, { useState, useMemo } from "react";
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
import { Package, Tag, UserPlus, Users, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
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

type SortKey = "name" | "quantity" | "avgPrice" | "totalValue";
type SortDir = "asc" | "desc";

function SortIcon({ active, dir }: { active: boolean; dir: SortDir }) {
  if (!active) return <ArrowUpDown className="h-3 w-3 ml-1 opacity-40" />;
  return dir === "asc" 
    ? <ArrowUp className="h-3 w-3 ml-1" /> 
    : <ArrowDown className="h-3 w-3 ml-1" />;
}

function SortableHead({ 
  label, sortKey, currentKey, currentDir, onSort, className 
}: { 
  label: string; sortKey: SortKey; currentKey: SortKey; currentDir: SortDir; 
  onSort: (key: SortKey) => void; className?: string;
}) {
  return (
    <TableHead 
      className={`sticky top-0 bg-card cursor-pointer select-none hover:text-foreground transition-colors ${className || ""}`}
      onClick={() => onSort(sortKey)}
    >
      <div className="flex items-center">
        {label}
        <SortIcon active={currentKey === sortKey} dir={currentDir} />
      </div>
    </TableHead>
  );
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
  const [sortKey, setSortKey] = useState<SortKey>("totalValue");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const sorted = useMemo(() => {
    return [...safeProducts].sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];
      const cmp = typeof va === "string" 
        ? (va as string).localeCompare(vb as string) 
        : (va as number) - (vb as number);
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [safeProducts, sortKey, sortDir]);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium flex items-center gap-2">
          <Icon className="h-4 w-4" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="max-h-[480px] overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <SortableHead label="Produto" sortKey="name" currentKey={sortKey} currentDir={sortDir} onSort={handleSort} />
                <SortableHead label="Qtd" sortKey="quantity" currentKey={sortKey} currentDir={sortDir} onSort={handleSort} className="text-center" />
                <SortableHead label="Ticket" sortKey="avgPrice" currentKey={sortKey} currentDir={sortDir} onSort={handleSort} className="text-right" />
                <SortableHead label="Total" sortKey="totalValue" currentKey={sortKey} currentDir={sortDir} onSort={handleSort} className="text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground">
                    {emptyMessage}
                  </TableCell>
                </TableRow>
              ) : (
                sorted.map((product, index) => (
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

type CouponSortKey = "code" | "ordersCount" | "avgOrdersPerCustomer" | "totalDiscount" | "totalRevenue";

function CouponTable({ coupons }: { coupons: CouponItem[] }) {
  const [sortKey, setSortKey] = useState<CouponSortKey>("totalRevenue");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const handleSort = (key: CouponSortKey) => {
    if (sortKey === key) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const sorted = useMemo(() => {
    return [...coupons].sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];
      const cmp = typeof va === "string"
        ? (va as string).localeCompare(vb as string)
        : (va as number) - (vb as number);
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [coupons, sortKey, sortDir]);

  const CouponSortHead = ({ label, sk, className }: { label: string; sk: CouponSortKey; className?: string }) => (
    <TableHead
      className={`sticky top-0 bg-card cursor-pointer select-none hover:text-foreground transition-colors ${className || ""}`}
      onClick={() => handleSort(sk)}
    >
      <div className="flex items-center">
        {label}
        <SortIcon active={sortKey === sk} dir={sortDir} />
      </div>
    </TableHead>
  );

  return (
    <div className="max-h-[480px] overflow-y-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <CouponSortHead label="Cupom" sk="code" />
            <CouponSortHead label="Pedidos" sk="ordersCount" className="text-center" />
            <CouponSortHead label="Média/Cliente" sk="avgOrdersPerCustomer" className="text-center" />
            <CouponSortHead label="Desconto" sk="totalDiscount" className="text-right" />
            <CouponSortHead label="Receita" sk="totalRevenue" className="text-right" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} className="text-center text-muted-foreground">
                Sem dados de cupons
              </TableCell>
            </TableRow>
          ) : (
            sorted.map((coupon, index) => (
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
            <CouponTable coupons={data.couponPerformance || []} />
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
