import React, { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Truck, Gift, DollarSign, TrendingUp, MapPin, BarChart3, Calendar } from "lucide-react";
import { useShippingAnalysis } from "@/hooks/useShippingAnalysis";
import { startOfMonth, endOfMonth, subMonths, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";

type PeriodOption = "currentMonth" | "lastMonth" | "last3Months";

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR").format(value);
}

function getPeriodDates(period: PeriodOption): { start: Date; end: Date } {
  const now = new Date();
  switch (period) {
    case "currentMonth":
      return { start: startOfMonth(now), end: now };
    case "lastMonth":
      const lastMonth = subMonths(now, 1);
      return { start: startOfMonth(lastMonth), end: endOfMonth(lastMonth) };
    case "last3Months":
      return { start: startOfMonth(subMonths(now, 2)), end: now };
    default:
      return { start: startOfMonth(now), end: now };
  }
}

const CHART_COLORS = {
  primary: "hsl(var(--primary))",
  secondary: "hsl(var(--muted-foreground))",
};

export default function ShippingPage() {
  const [period, setPeriod] = useState<PeriodOption>("currentMonth");
  const { start, end } = getPeriodDates(period);
  const { data, isLoading } = useShippingAnalysis(start, end);

  const metrics = data?.metrics;
  const byState = data?.byState || [];
  const distribution = data?.distribution || [];

  const periodLabel = period === "currentMonth" 
    ? format(start, "MMMM yyyy", { locale: ptBR })
    : period === "lastMonth"
    ? format(start, "MMMM yyyy", { locale: ptBR })
    : "Últimos 3 meses";

  const hasData = metrics && metrics.totalOrders > 0;

  return (
    <AppLayout>
      <div className="flex items-center justify-between mb-6">
        <PageHeader
          title="Análise de Frete"
          description="Custos, distribuição por UF e impacto na conversão"
        />
        <div className="flex items-center gap-3">
          <Select value={period} onValueChange={(v) => setPeriod(v as PeriodOption)}>
            <SelectTrigger className="w-[180px]">
              <Calendar className="h-4 w-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="currentMonth">Mês Atual</SelectItem>
              <SelectItem value="lastMonth">Mês Anterior</SelectItem>
              <SelectItem value="last3Months">Últimos 3 Meses</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {!hasData && !isLoading ? (
        <Card className="p-12 text-center">
          <div className="flex justify-center mb-4">
            <div className="p-4 rounded-full bg-primary/10">
              <Truck className="h-12 w-12 text-primary" />
            </div>
          </div>
          <h2 className="text-xl font-semibold mb-2">Sem Dados de Frete</h2>
          <p className="text-muted-foreground max-w-md mx-auto">
            Não há pedidos pagos no período selecionado para análise de frete.
          </p>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            <Card className="bg-card/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <DollarSign className="h-4 w-4 text-emerald-500" />
                  <span className="text-xs text-muted-foreground">Frete Médio</span>
                </div>
                {isLoading ? (
                  <Skeleton className="h-7 w-20" />
                ) : (
                  <div className="text-xl font-bold tabular-nums">
                    {formatCurrency(metrics?.avgShippingPaid || 0)}
                  </div>
                )}
                <p className="text-[10px] text-muted-foreground">pedidos pagos</p>
              </CardContent>
            </Card>

            <Card className="bg-card/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Gift className="h-4 w-4 text-purple-500" />
                  <span className="text-xs text-muted-foreground">Frete Grátis</span>
                </div>
                {isLoading ? (
                  <Skeleton className="h-7 w-16" />
                ) : (
                  <div className="text-xl font-bold tabular-nums">
                    {metrics?.freeShippingPct.toFixed(1)}%
                  </div>
                )}
                <p className="text-[10px] text-muted-foreground">
                  {formatNumber(metrics?.freeShippingCount || 0)} pedidos
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <BarChart3 className="h-4 w-4 text-blue-500" />
                  <span className="text-xs text-muted-foreground">Frete / Receita</span>
                </div>
                {isLoading ? (
                  <Skeleton className="h-7 w-16" />
                ) : (
                  <div className="text-xl font-bold tabular-nums">
                    {metrics?.shippingRevenueRatio.toFixed(1)}%
                  </div>
                )}
                <p className="text-[10px] text-muted-foreground">participação</p>
              </CardContent>
            </Card>

            <Card className="bg-card/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Truck className="h-4 w-4 text-orange-500" />
                  <span className="text-xs text-muted-foreground">Total Frete</span>
                </div>
                {isLoading ? (
                  <Skeleton className="h-7 w-24" />
                ) : (
                  <div className="text-xl font-bold tabular-nums">
                    {formatCurrency(metrics?.totalShipping || 0)}
                  </div>
                )}
                <p className="text-[10px] text-muted-foreground">{periodLabel}</p>
              </CardContent>
            </Card>

            <Card className="bg-card/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                  <span className="text-xs text-muted-foreground">Ticket c/ Frete</span>
                </div>
                {isLoading ? (
                  <Skeleton className="h-7 w-20" />
                ) : (
                  <div className="text-xl font-bold tabular-nums">
                    {formatCurrency(metrics?.avgTicketWithPaidShipping || 0)}
                  </div>
                )}
                <p className="text-[10px] text-muted-foreground">média</p>
              </CardContent>
            </Card>

            <Card className="bg-card/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Gift className="h-4 w-4 text-purple-500" />
                  <span className="text-xs text-muted-foreground">Ticket Grátis</span>
                </div>
                {isLoading ? (
                  <Skeleton className="h-7 w-20" />
                ) : (
                  <div className="text-xl font-bold tabular-nums">
                    {formatCurrency(metrics?.avgTicketWithFreeShipping || 0)}
                  </div>
                )}
                <p className="text-[10px] text-muted-foreground">média</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Distribution Chart */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Distribuição de Valores de Frete</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-[250px] w-full" />
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={distribution} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" tickFormatter={(v) => `${v}%`} />
                      <YAxis dataKey="range" type="category" width={80} tick={{ fontSize: 12 }} />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const data = payload[0].payload;
                          return (
                            <div className="bg-popover border rounded-lg p-2 shadow-lg">
                              <p className="font-medium">{data.range}</p>
                              <p className="text-sm text-muted-foreground">
                                {formatNumber(data.count)} pedidos ({data.pct.toFixed(1)}%)
                              </p>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="pct" radius={[0, 4, 4, 0]}>
                        {distribution.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={entry.range === "Grátis" ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* Top States Chart */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Frete Médio por UF (Top 10)</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-[250px] w-full" />
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={byState.slice(0, 10)} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" tickFormatter={(v) => formatCurrency(v)} />
                      <YAxis dataKey="state" type="category" width={40} tick={{ fontSize: 12 }} />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const data = payload[0].payload;
                          return (
                            <div className="bg-popover border rounded-lg p-2 shadow-lg">
                              <p className="font-medium">{data.state}</p>
                              <p className="text-sm">Frete médio: {formatCurrency(data.avgShipping)}</p>
                              <p className="text-sm text-muted-foreground">
                                {formatNumber(data.orders)} pedidos
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {data.freeShippingPct.toFixed(1)}% grátis
                              </p>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="avgShipping" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {/* State Table */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                Análise Detalhada por UF
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-[300px] w-full" />
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>UF</TableHead>
                        <TableHead className="text-center">Pedidos</TableHead>
                        <TableHead className="text-right">Receita</TableHead>
                        <TableHead className="text-right">Total Frete</TableHead>
                        <TableHead className="text-right">Frete Médio</TableHead>
                        <TableHead className="text-center">% Grátis</TableHead>
                        <TableHead className="text-right">Frete/Receita</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {byState.map((row) => (
                        <TableRow key={row.state}>
                          <TableCell className="font-medium">{row.state}</TableCell>
                          <TableCell className="text-center tabular-nums">{formatNumber(row.orders)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatCurrency(row.revenue)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatCurrency(row.totalShipping)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatCurrency(row.avgShipping)}</TableCell>
                          <TableCell className="text-center">
                            <span className={row.freeShippingPct > 50 ? "text-purple-500" : ""}>
                              {row.freeShippingPct.toFixed(1)}%
                            </span>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            <span className={row.shippingRevenueRatio > 10 ? "text-destructive" : ""}>
                              {row.shippingRevenueRatio.toFixed(1)}%
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </AppLayout>
  );
}
