import React, { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tag, Percent, TrendingDown, TrendingUp, ShoppingCart, DollarSign, Calendar, BarChart3 } from "lucide-react";
import { useCouponAnalysis } from "@/hooks/useCouponAnalysis";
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
  PieChart,
  Pie,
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

const PIE_COLORS = ["hsl(var(--primary))", "hsl(var(--muted))"];

export default function CouponsPage() {
  const [period, setPeriod] = useState<PeriodOption>("currentMonth");
  const { start, end } = getPeriodDates(period);
  const { data, isLoading } = useCouponAnalysis(start, end);

  const metrics = data?.metrics;
  const byCoupon = data?.byCoupon || [];
  const distribution = data?.distribution || [];

  const periodLabel = period === "currentMonth" 
    ? format(start, "MMMM yyyy", { locale: ptBR })
    : period === "lastMonth"
    ? format(start, "MMMM yyyy", { locale: ptBR })
    : "Últimos 3 meses";

  const hasData = metrics && metrics.totalOrders > 0;

  const pieData = metrics ? [
    { name: "Com Cupom", value: metrics.ordersWithCoupon },
    { name: "Sem Cupom", value: metrics.totalOrders - metrics.ordersWithCoupon },
  ] : [];

  return (
    <AppLayout>
      <div className="flex items-center justify-between mb-6">
        <PageHeader
          title="Análise de Cupons"
          description="Uso, desconto médio e impacto no ticket"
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
              <Tag className="h-12 w-12 text-primary" />
            </div>
          </div>
          <h2 className="text-xl font-semibold mb-2">Sem Dados de Cupons</h2>
          <p className="text-muted-foreground max-w-md mx-auto">
            Não há pedidos pagos no período selecionado para análise de cupons.
          </p>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            <Card className="bg-card/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Tag className="h-4 w-4 text-primary" />
                  <span className="text-xs text-muted-foreground">Com Cupom</span>
                </div>
                {isLoading ? (
                  <Skeleton className="h-7 w-16" />
                ) : (
                  <div className="text-xl font-bold tabular-nums">
                    {metrics?.ordersWithCouponPct.toFixed(1)}%
                  </div>
                )}
                <p className="text-[10px] text-muted-foreground">
                  {formatNumber(metrics?.ordersWithCoupon || 0)} pedidos
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <DollarSign className="h-4 w-4 text-destructive" />
                  <span className="text-xs text-muted-foreground">Total Desconto</span>
                </div>
                {isLoading ? (
                  <Skeleton className="h-7 w-24" />
                ) : (
                  <div className="text-xl font-bold tabular-nums">
                    {formatCurrency(metrics?.totalDiscount || 0)}
                  </div>
                )}
                <p className="text-[10px] text-muted-foreground">{periodLabel}</p>
              </CardContent>
            </Card>

            <Card className="bg-card/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Percent className="h-4 w-4 text-orange-500" />
                  <span className="text-xs text-muted-foreground">Desconto Médio</span>
                </div>
                {isLoading ? (
                  <Skeleton className="h-7 w-16" />
                ) : (
                  <div className="text-xl font-bold tabular-nums">
                    {metrics?.avgDiscountPct.toFixed(1)}%
                  </div>
                )}
                <p className="text-[10px] text-muted-foreground">
                  {formatCurrency(metrics?.avgDiscountPerOrder || 0)}/pedido
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <ShoppingCart className="h-4 w-4 text-emerald-500" />
                  <span className="text-xs text-muted-foreground">Ticket c/ Cupom</span>
                </div>
                {isLoading ? (
                  <Skeleton className="h-7 w-20" />
                ) : (
                  <div className="text-xl font-bold tabular-nums">
                    {formatCurrency(metrics?.avgTicketWithCoupon || 0)}
                  </div>
                )}
                <p className="text-[10px] text-muted-foreground">média</p>
              </CardContent>
            </Card>

            <Card className="bg-card/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <ShoppingCart className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">Ticket s/ Cupom</span>
                </div>
                {isLoading ? (
                  <Skeleton className="h-7 w-20" />
                ) : (
                  <div className="text-xl font-bold tabular-nums">
                    {formatCurrency(metrics?.avgTicketWithoutCoupon || 0)}
                  </div>
                )}
                <p className="text-[10px] text-muted-foreground">média</p>
              </CardContent>
            </Card>

            <Card className="bg-card/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  {(metrics?.ticketDifference || 0) >= 0 ? (
                    <TrendingUp className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <TrendingDown className="h-4 w-4 text-destructive" />
                  )}
                  <span className="text-xs text-muted-foreground">Diferença</span>
                </div>
                {isLoading ? (
                  <Skeleton className="h-7 w-20" />
                ) : (
                  <div className={`text-xl font-bold tabular-nums ${
                    (metrics?.ticketDifference || 0) >= 0 ? "text-emerald-500" : "text-destructive"
                  }`}>
                    {(metrics?.ticketDifference || 0) >= 0 ? "+" : ""}
                    {formatCurrency(metrics?.ticketDifference || 0)}
                  </div>
                )}
                <p className="text-[10px] text-muted-foreground">
                  {(metrics?.ticketDifferencePct || 0) >= 0 ? "+" : ""}
                  {metrics?.ticketDifferencePct.toFixed(1)}% vs sem cupom
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Pie Chart - Usage */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Distribuição de Pedidos</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-[250px] w-full" />
                ) : (
                  <div className="flex items-center justify-center">
                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={2}
                          dataKey="value"
                          label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={PIE_COLORS[index]} />
                          ))}
                        </Pie>
                        <Tooltip
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null;
                            const data = payload[0].payload;
                            return (
                              <div className="bg-popover border rounded-lg p-2 shadow-lg">
                                <p className="font-medium">{data.name}</p>
                                <p className="text-sm text-muted-foreground">
                                  {formatNumber(data.value)} pedidos
                                </p>
                              </div>
                            );
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Distribution Chart */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Distribuição por Faixa de Desconto</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-[250px] w-full" />
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={distribution} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" tickFormatter={(v) => `${v}%`} />
                      <YAxis dataKey="range" type="category" width={60} tick={{ fontSize: 12 }} />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const data = payload[0].payload;
                          return (
                            <div className="bg-popover border rounded-lg p-2 shadow-lg">
                              <p className="font-medium">Desconto {data.range}</p>
                              <p className="text-sm text-muted-foreground">
                                {formatNumber(data.count)} pedidos ({data.pct.toFixed(1)}%)
                              </p>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="pct" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Coupon Table */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <BarChart3 className="h-4 w-4" />
                Desempenho por Cupom
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-[300px] w-full" />
              ) : byCoupon.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Nenhum cupom utilizado no período
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Cupom</TableHead>
                        <TableHead className="text-center">Usos</TableHead>
                        <TableHead className="text-right">Receita</TableHead>
                        <TableHead className="text-right">Total Desconto</TableHead>
                        <TableHead className="text-right">Desc. Médio</TableHead>
                        <TableHead className="text-right">Ticket Médio</TableHead>
                        <TableHead className="text-right">% Desconto</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {byCoupon.slice(0, 20).map((row) => (
                        <TableRow key={row.coupon}>
                          <TableCell className="font-medium font-mono">{row.coupon}</TableCell>
                          <TableCell className="text-center tabular-nums">{formatNumber(row.orders)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatCurrency(row.revenue)}</TableCell>
                          <TableCell className="text-right tabular-nums text-destructive">
                            -{formatCurrency(row.totalDiscount)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{formatCurrency(row.avgDiscount)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatCurrency(row.avgTicket)}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            <span className={row.discountPct > 20 ? "text-destructive" : ""}>
                              {row.discountPct.toFixed(1)}%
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
