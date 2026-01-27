import React from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MonthlyFunnelData } from "@/hooks/useTrafficAnalysis";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown } from "lucide-react";

interface TrafficFunnelHistoryTableProps {
  data: MonthlyFunnelData[];
  isLoading: boolean;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR").format(Math.round(value));
}

function MoMVariation({ current, previous }: { current: number; previous: number | null }) {
  if (previous === null || previous === 0) return null;
  
  const delta = current - previous;
  if (delta === 0) return null;
  
  const isPositive = delta > 0;
  const Icon = isPositive ? TrendingUp : TrendingDown;
  
  return (
    <span className={cn(
      "inline-flex items-center gap-0.5 text-[10px] ml-1",
      isPositive ? "text-success" : "text-destructive"
    )}>
      <Icon className="h-2.5 w-2.5" />
      {isPositive ? "+" : ""}{delta.toFixed(1)}pp
    </span>
  );
}

export function TrafficFunnelHistoryTable({ data, isLoading }: TrafficFunnelHistoryTableProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Histórico do Funil (6 meses)</CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[300px] w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Histórico do Funil (6 meses)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-[200px] text-muted-foreground">
            Sem dados históricos disponíveis.
          </div>
        </CardContent>
      </Card>
    );
  }

  // Filter out months with no data - use users or addToCart as indicators
  const validData = data.filter(m => m.users > 0 || m.addToCart > 0);
  
  if (validData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Histórico do Funil (6 meses)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-[200px] text-muted-foreground">
            Sem dados históricos disponíveis para o período.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Histórico do Funil (6 meses)</CardTitle>
        <CardDescription>Evolução mensal das taxas de conversão</CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[100px]">Mês</TableHead>
              <TableHead className="text-right">Usuários</TableHead>
              <TableHead className="text-right">View Item</TableHead>
              <TableHead className="text-right">Carrinho</TableHead>
              <TableHead className="text-right">Checkout</TableHead>
              <TableHead className="text-right">Compras</TableHead>
              <TableHead className="text-right">User→Cart</TableHead>
              <TableHead className="text-right">Cart→Check</TableHead>
              <TableHead className="text-right">Check→Compra</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {validData.map((month, idx) => {
              const prevMonth = idx > 0 ? validData[idx - 1] : null;
              
              return (
                <TableRow key={month.month}>
                  <TableCell className="font-medium">{month.monthLabel}</TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">{formatNumber(month.users)}</TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">{formatNumber(month.viewItem)}</TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">{formatNumber(month.addToCart)}</TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">{formatNumber(month.checkout)}</TableCell>
                  <TableCell className="text-right tabular-nums font-medium">{formatNumber(month.purchase)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    <span>{month.userToCart.toFixed(2)}%</span>
                    <MoMVariation current={month.userToCart} previous={prevMonth?.userToCart ?? null} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <span>{month.cartToCheckout.toFixed(2)}%</span>
                    <MoMVariation current={month.cartToCheckout} previous={prevMonth?.cartToCheckout ?? null} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <span>{month.checkoutToPurchase.toFixed(2)}%</span>
                    <MoMVariation current={month.checkoutToPurchase} previous={prevMonth?.checkoutToPurchase ?? null} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
