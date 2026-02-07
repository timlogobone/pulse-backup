import React, { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart3, Info, Package } from "lucide-react";
import { cn } from "@/lib/utils";

interface ProductData {
  product_name: string;
  revenue: number;
  quantity: number;
  orders?: number;
}

interface ProductABCChartProps {
  products: ProductData[];
  isLoading?: boolean;
}

interface ABCProduct extends ProductData {
  cumulative_pct: number;
  revenue_pct: number;
  category: "A" | "B" | "C";
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(value);

export function ProductABCChart({ products, isLoading }: ProductABCChartProps) {
  const [showAll, setShowAll] = useState(false);

  const abcData = useMemo(() => {
    if (!products || products.length === 0) return { products: [], summary: { a: 0, b: 0, c: 0, aRevenue: 0, bRevenue: 0, cRevenue: 0 } };

    const totalRevenue = products.reduce((sum, p) => sum + (p.revenue || 0), 0);
    const sorted = [...products].sort((a, b) => (b.revenue || 0) - (a.revenue || 0));

    let cumulative = 0;
    const classified: ABCProduct[] = sorted.map(p => {
      const revenuePct = totalRevenue > 0 ? (p.revenue / totalRevenue) * 100 : 0;
      cumulative += revenuePct;

      let category: "A" | "B" | "C";
      if (cumulative <= 80) category = "A";
      else if (cumulative <= 95) category = "B";
      else category = "C";

      return {
        ...p,
        cumulative_pct: cumulative,
        revenue_pct: revenuePct,
        category,
      };
    });

    const aProducts = classified.filter(p => p.category === "A");
    const bProducts = classified.filter(p => p.category === "B");
    const cProducts = classified.filter(p => p.category === "C");

    return {
      products: classified,
      summary: {
        a: aProducts.length,
        b: bProducts.length,
        c: cProducts.length,
        aRevenue: aProducts.reduce((sum, p) => sum + p.revenue, 0),
        bRevenue: bProducts.reduce((sum, p) => sum + p.revenue, 0),
        cRevenue: cProducts.reduce((sum, p) => sum + p.revenue, 0),
      },
    };
  }, [products]);

  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <div className="h-5 bg-muted rounded w-48 animate-pulse" />
        </CardHeader>
        <CardContent>
          <div className="h-48 bg-muted rounded animate-pulse" />
        </CardContent>
      </Card>
    );
  }

  if (abcData.products.length === 0) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            Curva ABC de Produtos
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-foreground/60">
            <Package className="h-12 w-12 mb-2 opacity-50" />
            <p className="text-sm">Sem dados de produtos para análise.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const totalRevenue = abcData.summary.aRevenue + abcData.summary.bRevenue + abcData.summary.cRevenue;
  const totalProducts = abcData.summary.a + abcData.summary.b + abcData.summary.c;
  const displayProducts = showAll ? abcData.products : abcData.products.slice(0, 15);

  return (
    <TooltipProvider>
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Curva ABC de Produtos
              <Tooltip>
                <TooltipTrigger>
                  <Info className="h-3.5 w-3.5 text-foreground/40" />
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  <p>
                    <strong>A:</strong> 20% dos produtos = 80% da receita<br />
                    <strong>B:</strong> 30% dos produtos = 15% da receita<br />
                    <strong>C:</strong> 50% dos produtos = 5% da receita
                  </p>
                </TooltipContent>
              </Tooltip>
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Summary cards */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3 text-center">
              <Badge className="bg-emerald-500 text-white mb-1">A</Badge>
              <p className="text-lg font-bold text-emerald-500 tabular-nums">{abcData.summary.a}</p>
              <p className="text-[10px] text-foreground/60">
                {totalProducts > 0 ? ((abcData.summary.a / totalProducts) * 100).toFixed(0) : 0}% SKUs
              </p>
              <p className="text-xs text-foreground/80 font-medium">
                {totalRevenue > 0 ? ((abcData.summary.aRevenue / totalRevenue) * 100).toFixed(0) : 0}% Receita
              </p>
            </div>
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 text-center">
              <Badge className="bg-amber-500 text-white mb-1">B</Badge>
              <p className="text-lg font-bold text-amber-500 tabular-nums">{abcData.summary.b}</p>
              <p className="text-[10px] text-foreground/60">
                {totalProducts > 0 ? ((abcData.summary.b / totalProducts) * 100).toFixed(0) : 0}% SKUs
              </p>
              <p className="text-xs text-foreground/80 font-medium">
                {totalRevenue > 0 ? ((abcData.summary.bRevenue / totalRevenue) * 100).toFixed(0) : 0}% Receita
              </p>
            </div>
            <div className="bg-slate-500/10 border border-slate-500/20 rounded-lg p-3 text-center">
              <Badge className="bg-slate-500 text-white mb-1">C</Badge>
              <p className="text-lg font-bold text-slate-500 tabular-nums">{abcData.summary.c}</p>
              <p className="text-[10px] text-foreground/60">
                {totalProducts > 0 ? ((abcData.summary.c / totalProducts) * 100).toFixed(0) : 0}% SKUs
              </p>
              <p className="text-xs text-foreground/80 font-medium">
                {totalRevenue > 0 ? ((abcData.summary.cRevenue / totalRevenue) * 100).toFixed(0) : 0}% Receita
              </p>
            </div>
          </div>

          {/* Products table */}
          <div className="max-h-[300px] overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[40px]">#</TableHead>
                  <TableHead>Produto</TableHead>
                  <TableHead className="text-right">Receita</TableHead>
                  <TableHead className="text-right">% Acum.</TableHead>
                  <TableHead className="text-center w-[60px]">Curva</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayProducts.map((product, idx) => (
                  <TableRow key={idx} className="text-sm">
                    <TableCell className="text-foreground/50 tabular-nums">{idx + 1}</TableCell>
                    <TableCell className="font-medium max-w-[200px] truncate" title={product.product_name}>
                      {product.product_name}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatCurrency(product.revenue)}</TableCell>
                    <TableCell className="text-right tabular-nums text-foreground/70">
                      {product.cumulative_pct.toFixed(1)}%
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        className={cn(
                          "text-white",
                          product.category === "A" && "bg-emerald-500",
                          product.category === "B" && "bg-amber-500",
                          product.category === "C" && "bg-slate-500"
                        )}
                      >
                        {product.category}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {abcData.products.length > 15 && (
            <button
              onClick={() => setShowAll(!showAll)}
              className="text-xs text-primary hover:underline w-full text-center"
            >
              {showAll ? "Mostrar menos" : `Ver todos (${abcData.products.length} produtos)`}
            </button>
          )}
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
