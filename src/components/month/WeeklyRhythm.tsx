import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { WeekData } from "@/hooks/useMonthPacing";

interface WeeklyRhythmProps {
  weeks: WeekData[];
}

export function WeeklyRhythm({ weeks }: WeeklyRhythmProps) {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatPercent = (value: number) => {
    return `${(value * 100).toFixed(1)}%`;
  };

  const getStatusColor = (real: number, proj: number) => {
    if (proj === 0) return "";
    const diff = real - proj;
    if (diff > 0.05) return "text-emerald-500";
    if (diff < -0.05) return "text-rose-500";
    return "text-amber-500";
  };

  // Calculate totals
  const totals = weeks.reduce(
    (acc, w) => ({
      revenue: acc.revenue + w.revenue,
      spend: acc.spend + w.spend,
      orders: acc.orders + w.orders,
      daysElapsed: acc.daysElapsed + w.daysElapsed,
    }),
    { revenue: 0, spend: 0, orders: 0, daysElapsed: 0 }
  );

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Ritmo por Semana</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">Semana</TableHead>
                <TableHead className="text-right">Investido</TableHead>
                <TableHead className="text-right">Receita</TableHead>
                <TableHead className="text-right">R$/Dia</TableHead>
                <TableHead className="text-right">Vendas</TableHead>
                <TableHead className="text-right">Vendas/Dia</TableHead>
                <TableHead className="text-right">% Real</TableHead>
                <TableHead className="text-right">Proj %</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {weeks.map((week) => (
                <TableRow key={week.week}>
                  <TableCell className="font-medium">
                    <div className="flex flex-col">
                      <span>{week.week}</span>
                      <span className="text-xs text-muted-foreground">
                        {week.startDay}-{week.endDay}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatCurrency(week.spend)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatCurrency(week.revenue)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {formatCurrency(week.revenuePerDay)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {week.orders}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {week.ordersPerDay.toFixed(1)}
                  </TableCell>
                  <TableCell className={cn("text-right tabular-nums font-medium", getStatusColor(week.realShare, week.projShare))}>
                    {formatPercent(week.realShare)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {formatPercent(week.projShare)}
                  </TableCell>
                </TableRow>
              ))}

              {/* Totals Row */}
              <TableRow className="border-t-2 font-bold bg-muted/30">
                <TableCell>TOTAL</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCurrency(totals.spend)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCurrency(totals.revenue)}
                </TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">
                  {formatCurrency(totals.daysElapsed > 0 ? totals.revenue / totals.daysElapsed : 0)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {totals.orders}
                </TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">
                  {(totals.daysElapsed > 0 ? totals.orders / totals.daysElapsed : 0).toFixed(1)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  100%
                </TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">
                  100%
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
