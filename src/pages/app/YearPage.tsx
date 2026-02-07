import React, { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAccount } from "@/contexts/AccountContext";
import { useYearlyMetrics, MonthlyMetric } from "@/hooks/useYearlyMetrics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { 
  CalendarRange, 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  ShoppingCart,
  Target,
  BarChart3,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";

function formatCurrency(value: number): string {
  if (value >= 1000000) {
    return `R$ ${(value / 1000000).toFixed(2)}M`;
  }
  if (value >= 1000) {
    return `R$ ${(value / 1000).toFixed(1)}k`;
  }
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

function StatusBadge({ status }: { status: MonthlyMetric["status"] }) {
  switch (status) {
    case "ahead":
      return (
        <Badge className="bg-green-500/10 text-green-500 border-green-500/30">
          <CheckCircle2 className="h-3 w-3 mr-1" />
          Acima
        </Badge>
      );
    case "on-track":
      return (
        <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/30">
          <Target className="h-3 w-3 mr-1" />
          No ritmo
        </Badge>
      );
    case "behind":
      return (
        <Badge className="bg-red-500/10 text-red-500 border-red-500/30">
          <AlertTriangle className="h-3 w-3 mr-1" />
          Abaixo
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="text-muted-foreground">
          <Clock className="h-3 w-3 mr-1" />
          Pendente
        </Badge>
      );
  }
}

export default function YearPage() {
  const { currentAccount } = useAccount();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  
  const { monthlyMetrics, totals, isLoading, hasData } = useYearlyMetrics(year);

  const breadcrumbs = [
    { label: "Visão Geral", href: `/account/${currentAccount?.id}/overview` },
    { label: "Ano" },
  ];

  const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear - i);

  if (isLoading) {
    return (
      <AppLayout>
        <PageHeader 
          title="Acompanhamento Anual" 
          description="Visão consolidada do ano mês a mês"
          breadcrumbs={breadcrumbs}
        />
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
          <Skeleton className="h-96" />
        </div>
      </AppLayout>
    );
  }

  const revenuePct = totals.revenueTarget > 0 
    ? (totals.revenue / totals.revenueTarget) * 100 
    : 0;
  const spendPct = totals.spendTarget > 0 
    ? (totals.spend / totals.spendTarget) * 100 
    : 0;

  return (
    <AppLayout>
      <PageHeader 
        title="Acompanhamento Anual" 
        description="Visão consolidada do ano mês a mês"
        breadcrumbs={breadcrumbs}
      >
        <Select value={year.toString()} onValueChange={(v) => setYear(Number(v))}>
          <SelectTrigger className="w-32">
            <CalendarRange className="h-4 w-4 mr-2" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {yearOptions.map((y) => (
              <SelectItem key={y} value={y.toString()}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </PageHeader>

      {/* Year Totals */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card className="glass-card">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Receita</span>
              <DollarSign className="h-4 w-4 text-primary" />
            </div>
            <p className="text-2xl font-bold tabular-nums">{formatCurrency(totals.revenue)}</p>
            <div className="mt-2">
              <div className="flex justify-between text-xs text-muted-foreground mb-1">
                <span>Meta: {formatCurrency(totals.revenueTarget)}</span>
                <span>{formatPercent(revenuePct)}</span>
              </div>
              <Progress value={Math.min(revenuePct, 100)} className="h-1.5" />
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Investimento</span>
              <TrendingDown className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-2xl font-bold tabular-nums">{formatCurrency(totals.spend)}</p>
            <div className="mt-2">
              <div className="flex justify-between text-xs text-muted-foreground mb-1">
                <span>Meta: {formatCurrency(totals.spendTarget)}</span>
                <span>{formatPercent(spendPct)}</span>
              </div>
              <Progress value={Math.min(spendPct, 100)} className="h-1.5" />
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Pedidos</span>
              <ShoppingCart className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-2xl font-bold tabular-nums">{totals.orders.toLocaleString("pt-BR")}</p>
            <p className="text-xs text-muted-foreground mt-2">
              Ticket médio: {formatCurrency(totals.avgTicket)}
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">ROAS Médio</span>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className={cn(
              "text-2xl font-bold tabular-nums",
              totals.avgRoas >= 3 ? "text-green-500" : totals.avgRoas >= 2 ? "text-amber-500" : "text-red-500"
            )}>
              {totals.avgRoas.toFixed(2)}x
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              Conv. média: {formatPercent(totals.avgConvRate)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Progress Timeline */}
      <Card className="glass-card mb-6">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            Linha do Tempo {year}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 overflow-x-auto pb-2">
            {monthlyMetrics.map((m) => {
              const pct = Math.min(m.revenuePct, 100);
              return (
                <div 
                  key={m.month} 
                  className="flex-1 min-w-[60px] text-center"
                >
                  <p className="text-xs font-medium mb-1">{m.monthLabel}</p>
                  <div className="h-20 bg-muted/30 rounded relative flex items-end justify-center overflow-hidden">
                    <div 
                      className={cn(
                        "absolute bottom-0 left-0 right-0 transition-all",
                        m.status === "ahead" ? "bg-green-500/50" :
                        m.status === "on-track" ? "bg-blue-500/50" :
                        m.status === "behind" ? "bg-red-500/50" :
                        "bg-muted"
                      )}
                      style={{ height: `${pct}%` }}
                    />
                    <span className="relative z-10 text-xs font-medium pb-1">
                      {m.revenuePct > 0 ? `${m.revenuePct.toFixed(0)}%` : "-"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Monthly Details Table */}
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Detalhamento Mensal</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="w-20">Mês</TableHead>
                  <TableHead className="text-right">Receita</TableHead>
                  <TableHead className="text-right">Meta</TableHead>
                  <TableHead className="text-right">%</TableHead>
                  <TableHead className="text-right">Invest.</TableHead>
                  <TableHead className="text-right">ROAS</TableHead>
                  <TableHead className="text-right">Pedidos</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {monthlyMetrics.map((m) => (
                  <TableRow key={m.month} className="hover:bg-muted/20">
                    <TableCell className="font-medium">{m.monthLabel}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {m.revenue > 0 ? formatCurrency(m.revenue) : "-"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {m.revenueTarget > 0 ? formatCurrency(m.revenueTarget) : "-"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <span className={cn(
                        m.revenuePct >= 100 ? "text-green-500" :
                        m.revenuePct >= 80 ? "text-amber-500" :
                        m.revenuePct > 0 ? "text-red-500" : "text-muted-foreground"
                      )}>
                        {m.revenuePct > 0 ? formatPercent(m.revenuePct) : "-"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {m.spend > 0 ? formatCurrency(m.spend) : "-"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <span className={cn(
                        m.roas >= 3 ? "text-green-500" :
                        m.roas >= 2 ? "text-amber-500" :
                        m.roas > 0 ? "text-red-500" : "text-muted-foreground"
                      )}>
                        {m.roas > 0 ? `${m.roas.toFixed(2)}x` : "-"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {m.orders > 0 ? m.orders.toLocaleString("pt-BR") : "-"}
                    </TableCell>
                    <TableCell className="text-center">
                      <StatusBadge status={m.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </AppLayout>
  );
}
