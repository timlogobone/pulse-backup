import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { WeekData } from "@/hooks/useMonthPacing";
import { TrendingUp } from "lucide-react";

interface InvestmentPacingProps {
  weeks: WeekData[];
  targetSpend: number;
}

export function InvestmentPacing({ weeks, targetSpend }: InvestmentPacingProps) {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <TrendingUp className="h-5 w-5" />
          Pacing de Investimento
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">Semana</TableHead>
                <TableHead className="text-right">Proj. Invest.</TableHead>
                <TableHead className="text-right">Real</TableHead>
                <TableHead className="text-right">Saldo</TableHead>
                <TableHead className="text-right">Recom./Dia</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {weeks.map((week) => {
                const projInvest = targetSpend * week.projShare;
                const saldo = projInvest - week.spend;
                const daysRemaining = week.daysTotal - week.daysElapsed;
                const recomPerDay = daysRemaining > 0 ? saldo / daysRemaining : 0;

                return (
                  <TableRow key={week.week}>
                    <TableCell className="font-medium">{week.week}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatCurrency(projInvest)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(week.spend)}
                    </TableCell>
                    <TableCell className={cn(
                      "text-right tabular-nums font-medium",
                      saldo > 0 ? "text-emerald-500" : saldo < 0 ? "text-rose-500" : ""
                    )}>
                      {formatCurrency(saldo)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {daysRemaining > 0 ? formatCurrency(recomPerDay) : "-"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
