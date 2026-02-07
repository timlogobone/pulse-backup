import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdsMarginByState, StateMarginData } from "@/hooks/useAdsMarginByState";
import { TrendingUp, TrendingDown, MapPin, DollarSign, ShoppingCart, Percent } from "lucide-react";
import { cn } from "@/lib/utils";

interface AdsMarginByStateCardProps {
  days: number;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

function MarginBadge({ marginPct }: { marginPct: number }) {
  if (marginPct >= 50) {
    return (
      <Badge className="bg-green-500/10 text-green-500 border-green-500/30">
        <TrendingUp className="h-3 w-3 mr-1" />
        {formatPercent(marginPct)}
      </Badge>
    );
  }
  if (marginPct >= 30) {
    return (
      <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/30">
        {formatPercent(marginPct)}
      </Badge>
    );
  }
  return (
    <Badge className="bg-red-500/10 text-red-500 border-red-500/30">
      <TrendingDown className="h-3 w-3 mr-1" />
      {formatPercent(marginPct)}
    </Badge>
  );
}

export function AdsMarginByStateCard({ days }: AdsMarginByStateCardProps) {
  const { data, totals, isLoading } = useAdsMarginByState(days);

  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (data.length === 0) {
    return (
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            Margem por Estado
          </CardTitle>
        </CardHeader>
        <CardContent className="text-center py-8">
          <p className="text-muted-foreground">
            Sem dados de pedidos por estado disponíveis.
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Configure integrações para visualizar a análise regional.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Top 10 states
  const topStates = data.slice(0, 10);

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            Margem por Estado
          </CardTitle>
          <Badge variant="outline" className="text-xs">
            Últimos {days} dias
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Análise de margem estimada por UF (investimento proporcional à receita)
        </p>
      </CardHeader>
      <CardContent>
        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <div className="bg-muted/30 rounded-lg p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <DollarSign className="h-3 w-3" />
              Receita Total
            </div>
            <p className="text-lg font-bold tabular-nums">{formatCurrency(totals.totalRevenue)}</p>
          </div>
          <div className="bg-muted/30 rounded-lg p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <ShoppingCart className="h-3 w-3" />
              Pedidos
            </div>
            <p className="text-lg font-bold tabular-nums">{totals.totalOrders}</p>
          </div>
          <div className="bg-muted/30 rounded-lg p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <TrendingDown className="h-3 w-3" />
              Invest. Est.
            </div>
            <p className="text-lg font-bold tabular-nums">{formatCurrency(totals.totalSpend)}</p>
          </div>
          <div className="bg-muted/30 rounded-lg p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <Percent className="h-3 w-3" />
              Margem Média
            </div>
            <p className={cn(
              "text-lg font-bold tabular-nums",
              totals.avgMargin >= 50 ? "text-green-500" : totals.avgMargin >= 30 ? "text-amber-500" : "text-red-500"
            )}>
              {formatPercent(totals.avgMargin)}
            </p>
          </div>
        </div>

        {/* States Table */}
        <div className="rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead className="w-16">UF</TableHead>
                <TableHead className="text-right">Receita</TableHead>
                <TableHead className="text-right">Pedidos</TableHead>
                <TableHead className="text-right">Invest. Est.</TableHead>
                <TableHead className="text-right">Margem</TableHead>
                <TableHead className="text-right">Conv.</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {topStates.map((state) => (
                <TableRow key={state.state} className="hover:bg-muted/20">
                  <TableCell className="font-medium">{state.state}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatCurrency(state.revenue)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {state.orders}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {formatCurrency(state.estimatedSpend)}
                  </TableCell>
                  <TableCell className="text-right">
                    <MarginBadge marginPct={state.marginPct} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {formatPercent(state.convRate)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {data.length > 10 && (
          <p className="text-xs text-muted-foreground text-center mt-3">
            Mostrando top 10 de {data.length} estados
          </p>
        )}
      </CardContent>
    </Card>
  );
}
