import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { WeekData } from "@/hooks/useMonthPacing";
import { DollarSign, TrendingUp, TrendingDown, Minus } from "lucide-react";

interface RevenuePacingProps {
  weeks: WeekData[];
  targetRevenue: number;
}

export function RevenuePacing({ weeks, targetRevenue }: RevenuePacingProps) {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const getStatusBadge = (gap: number, proj: number) => {
    if (proj === 0) return null;
    const percent = (gap / proj) * 100;
    
    if (percent > 10) {
      return (
        <Badge variant="outline" className="bg-emerald-500/20 text-emerald-500 border-emerald-500/30 gap-1">
          <TrendingUp className="h-3 w-3" />
          +{percent.toFixed(0)}%
        </Badge>
      );
    } else if (percent < -10) {
      return (
        <Badge variant="outline" className="bg-rose-500/20 text-rose-500 border-rose-500/30 gap-1">
          <TrendingDown className="h-3 w-3" />
          {percent.toFixed(0)}%
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="bg-amber-500/20 text-amber-500 border-amber-500/30 gap-1">
        <Minus className="h-3 w-3" />
        No ritmo
      </Badge>
    );
  };

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <DollarSign className="h-5 w-5" />
          Projeção de Faturamento
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">Semana</TableHead>
                <TableHead className="text-right">Proj. Receita</TableHead>
                <TableHead className="text-right">Real</TableHead>
                <TableHead className="text-right">Gap</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {weeks.map((week) => {
                const projRevenue = targetRevenue * week.projShare;
                const gap = week.revenue - projRevenue;

                return (
                  <TableRow key={week.week}>
                    <TableCell className="font-medium">{week.week}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatCurrency(projRevenue)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(week.revenue)}
                    </TableCell>
                    <TableCell className={cn(
                      "text-right tabular-nums font-medium",
                      gap > 0 ? "text-emerald-500" : gap < 0 ? "text-rose-500" : ""
                    )}>
                      {gap >= 0 ? "+" : ""}{formatCurrency(gap)}
                    </TableCell>
                    <TableCell className="text-right">
                      {getStatusBadge(gap, projRevenue)}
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
