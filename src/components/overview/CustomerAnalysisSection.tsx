import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import { CustomerAnalysisData } from "@/hooks/useCustomerAnalysis";
import { CustomerTrendPoint } from "@/hooks/useCustomerTrend";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, UserPlus, Target, TrendingUp } from "lucide-react";

interface CustomerAnalysisSectionProps {
  data: CustomerAnalysisData | undefined;
  isLoading: boolean;
  trendData?: CustomerTrendPoint[];
  trendLoading?: boolean;
}

const COLORS = {
  new: "hsl(var(--chart-1))",
  returning: "hsl(var(--chart-2))",
};

const chartConfig = {
  new: { label: "Novos", color: COLORS.new },
  returning: { label: "Recorrentes", color: COLORS.returning },
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPercent(value: number | undefined | null): string {
  if (value === undefined || value === null || isNaN(value)) return "0%";
  return `${value.toFixed(1)}%`;
}

export function CustomerAnalysisSection({ data, isLoading, trendData, trendLoading }: CustomerAnalysisSectionProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
        <Skeleton className="h-48 lg:col-span-2" />
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const pieData = [
    { name: "Novos", value: data.newCustomers.revenue, pct: data.newCustomersPct },
    { name: "Recorrentes", value: data.returningCustomers.revenue, pct: data.returningCustomersPct },
  ];

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Análise de Clientes</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* New Customers Card */}
        <Card className="bg-chart-1/10 border-chart-1/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <UserPlus className="h-4 w-4 text-chart-1" />
              <span className="text-sm font-medium">Clientes Novos</span>
            </div>
            <div className="space-y-2">
              <div>
                <p className="text-xs text-muted-foreground">Faturamento</p>
                <p className="text-lg font-bold tabular-nums">{formatCurrency(data.newCustomers.revenue)}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-xs text-muted-foreground">Pedidos</p>
                  <p className="text-sm font-semibold tabular-nums">{data.newCustomers.orders}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Ticket</p>
                  <p className="text-sm font-semibold tabular-nums">{formatCurrency(data.newCustomers.avgTicket)}</p>
                </div>
              </div>
              <div className="pt-1 border-t border-chart-1/20">
                <p className="text-xs text-muted-foreground">Uso de Cupom</p>
                <p className="text-sm font-semibold tabular-nums">{formatPercent(data.newCustomers.couponPct)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Returning Customers Card */}
        <Card className="bg-chart-2/10 border-chart-2/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <Users className="h-4 w-4 text-chart-2" />
              <span className="text-sm font-medium">Clientes Recorrentes</span>
            </div>
            <div className="space-y-2">
              <div>
                <p className="text-xs text-muted-foreground">Faturamento</p>
                <p className="text-lg font-bold tabular-nums">{formatCurrency(data.returningCustomers.revenue)}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-xs text-muted-foreground">Pedidos</p>
                  <p className="text-sm font-semibold tabular-nums">{data.returningCustomers.orders}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Ticket</p>
                  <p className="text-sm font-semibold tabular-nums">{formatCurrency(data.returningCustomers.avgTicket)}</p>
                </div>
              </div>
              <div className="pt-1 border-t border-chart-2/20">
                <p className="text-xs text-muted-foreground">Uso de Cupom</p>
                <p className="text-sm font-semibold tabular-nums">{formatPercent(data.returningCustomers.couponPct)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* CAC Card */}
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <Target className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Custo de Aquisição</span>
            </div>
            <div className="space-y-2">
              <div>
                <p className="text-xs text-muted-foreground">CAC</p>
                <p className="text-lg font-bold tabular-nums">{formatCurrency(data.cac)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Investimento Total</p>
                <p className="text-sm font-semibold tabular-nums">{formatCurrency(data.totalSpend)}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-primary/20">
                <div>
                  <p className="text-xs text-muted-foreground">Cupom Nov.</p>
                  <p className="text-sm font-semibold tabular-nums">{data.newCustomers.ordersWithCoupon}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Cupom Rec.</p>
                  <p className="text-sm font-semibold tabular-nums">{data.returningCustomers.ordersWithCoupon}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Pie Chart + Order Distribution */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-medium">Distribuição</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Revenue Distribution - Pie Chart */}
            <div>
              <p className="text-xs text-muted-foreground mb-2">Por Receita</p>
              <div className="flex items-center gap-6">
                <ChartContainer config={chartConfig} className="h-28 w-28 shrink-0">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={28}
                      outerRadius={45}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      <Cell fill={COLORS.new} />
                      <Cell fill={COLORS.returning} />
                    </Pie>
                    <ChartTooltip 
                      content={<ChartTooltipContent formatter={(value) => formatCurrency(Number(value))} />} 
                    />
                  </PieChart>
                </ChartContainer>
                
                {/* External legend */}
                <div className="flex flex-col justify-center gap-2">
                  {pieData.map((item, index) => (
                    <div key={item.name} className="flex items-center gap-2">
                      <div 
                        className="w-2.5 h-2.5 rounded-full shrink-0" 
                        style={{ backgroundColor: index === 0 ? COLORS.new : COLORS.returning }} 
                      />
                      <div>
                        <p className="text-xs font-medium">{item.name}: {item.pct.toFixed(1)}%</p>
                        <p className="text-xs text-muted-foreground">{formatCurrency(item.value)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            
            {/* Order Distribution - Horizontal Bars */}
            <div className="pt-3 border-t">
              <p className="text-xs text-muted-foreground mb-2">Por Quantidade de Pedidos</p>
              <div className="space-y-2">
                {/* New Customers Bar */}
                <div className="flex items-center gap-2">
                  <div className="w-16 text-xs font-medium">Novos</div>
                  <div className="flex-1 h-5 bg-muted rounded-full overflow-hidden">
                    <div 
                      className="h-full rounded-full transition-all duration-500"
                      style={{ 
                        width: `${data.newOrdersPct}%`,
                        backgroundColor: COLORS.new
                      }}
                    />
                  </div>
                  <div className="w-20 text-xs text-right tabular-nums">
                    {data.newOrdersPct.toFixed(1)}% ({data.newCustomers.orders})
                  </div>
                </div>
                
                {/* Returning Customers Bar */}
                <div className="flex items-center gap-2">
                  <div className="w-16 text-xs font-medium">Recorr.</div>
                  <div className="flex-1 h-5 bg-muted rounded-full overflow-hidden">
                    <div 
                      className="h-full rounded-full transition-all duration-500"
                      style={{ 
                        width: `${data.returningOrdersPct}%`,
                        backgroundColor: COLORS.returning
                      }}
                    />
                  </div>
                  <div className="w-20 text-xs text-right tabular-nums">
                    {data.returningOrdersPct.toFixed(1)}% ({data.returningCustomers.orders})
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Customer Trend Evolution */}
      {(trendLoading || (trendData && trendData.length > 0)) && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Evolução Mensal — Novos vs Recorrentes (Pedidos)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {trendLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <ChartContainer
                config={{
                  newOrders: { label: "Novos", color: COLORS.new },
                  returningOrders: { label: "Recorrentes", color: COLORS.returning },
                }}
                className="h-48 w-full"
              >
                <BarChart data={trendData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={40} />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        formatter={(value, name) => {
                          const label = name === "newOrders" ? "Novos" : "Recorrentes";
                          return `${label}: ${Number(value).toLocaleString("pt-BR")}`;
                        }}
                      />
                    }
                  />
                  <Bar dataKey="newOrders" stackId="a" fill={COLORS.new} radius={[0, 0, 0, 0]} />
                  <Bar dataKey="returningOrders" stackId="a" fill={COLORS.returning} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
