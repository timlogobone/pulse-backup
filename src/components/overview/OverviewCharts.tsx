import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CardHeaderWithTooltip } from "@/components/shared/CardHeaderWithTooltip";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { OverviewChartData } from "@/hooks/useOverviewCharts";
import { Skeleton } from "@/components/ui/skeleton";
import { CreditCard, TrendingUp, HelpCircle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";

interface OverviewChartsProps {
  data: OverviewChartData | undefined;
  isLoading: boolean;
  comparisonLabel?: string | null;
}

const chartConfig = {
  revenue: { label: "Faturamento", color: "hsl(var(--chart-1))" },
  sessions: { label: "Sessões", color: "hsl(var(--chart-2))" },
  orders: { label: "Pedidos", color: "hsl(var(--chart-3))" },
  products: { label: "Produtos", color: "hsl(var(--chart-4))" },
};

const CHART_TOOLTIPS = {
  revenueByDay: "Evolução diária do faturamento (receita faturada) ao longo do período selecionado. Representa o valor dos pedidos pagos/confirmados.",
  sessionsByDay: "Quantidade de sessões (visitas) ao site por dia. Cada sessão representa uma visita única de um usuário.",
  productsByDay: "Quantidade de produtos vendidos por dia. Contabiliza o total de itens nos pedidos pagos.",
  ordersByDay: "Quantidade de pedidos faturados (pagos/confirmados) por dia ao longo do período.",
  cardPaymentValue: "Valor total faturado via pagamentos com cartão de crédito/débito no período.",
  cardPaymentProfit: "Lucro bruto estimado dos produtos vendidos via cartão, antes de descontos e taxas.",
};

function formatCurrency(value: number): string {
  if (value >= 1000) {
    return `R$ ${(value / 1000).toFixed(1)}k`;
  }
  return `R$ ${value.toFixed(0)}`;
}

function formatCurrencyFull(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatNumber(value: number): string {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}k`;
  }
  return value.toFixed(0);
}

export function OverviewCharts({ data, isLoading, comparisonLabel }: OverviewChartsProps) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Skeleton className="h-64" />
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
            <Skeleton className="h-36" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <TooltipProvider>
      <div className="space-y-4">
        {/* First row: Revenue Chart + Highlight Cards + Sessions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Revenue Chart - Area */}
          <Card>
            <CardHeaderWithTooltip 
              title="Faturamento por Dia" 
              tooltip={CHART_TOOLTIPS.revenueByDay}
              className="pb-2"
            />
          <CardContent>
            <ChartContainer config={chartConfig} className="h-56 w-full">
              <AreaChart data={data.revenueByDay} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="fillRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0.1} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" vertical={false} />
                <XAxis 
                  dataKey="label" 
                  tick={{ fontSize: 10 }} 
                  tickLine={false} 
                  axisLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis 
                  tick={{ fontSize: 10 }} 
                  tickLine={false} 
                  axisLine={false}
                  tickFormatter={formatCurrency}
                  width={60}
                />
                <ChartTooltip 
                  content={<ChartTooltipContent formatter={(value) => formatCurrencyFull(Number(value))} />} 
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="hsl(var(--chart-1))"
                  fill="url(#fillRevenue)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Right column: Highlight cards + Sessions chart */}
        <div className="space-y-4">
          {/* Highlight cards */}
          <div className="grid grid-cols-2 gap-4">
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-primary" />
                    <span className="text-xs text-muted-foreground">Valor Faturado Cartão</span>
                  </div>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <HelpCircle className="h-3 w-3 text-muted-foreground/50 hover:text-muted-foreground cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-xs">
                      <p className="text-sm">{CHART_TOOLTIPS.cardPaymentValue}</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <p className="text-xl font-bold tabular-nums">{formatCurrencyFull(data.cardPaymentValue)}</p>
              </CardContent>
            </Card>
            <Card className="bg-chart-3/10 border-chart-3/20">
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-chart-3" />
                    <span className="text-xs text-muted-foreground">Lucro Produtos Cartão</span>
                  </div>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <HelpCircle className="h-3 w-3 text-muted-foreground/50 hover:text-muted-foreground cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-xs">
                      <p className="text-sm">{CHART_TOOLTIPS.cardPaymentProfit}</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <p className="text-xl font-bold tabular-nums">{formatCurrencyFull(data.cardPaymentProfit)}</p>
              </CardContent>
            </Card>
          </div>

          {/* Sessions Chart - Bar */}
          <Card>
            <CardHeaderWithTooltip 
              title="Sessões por Dia" 
              tooltip={CHART_TOOLTIPS.sessionsByDay}
              className="pb-2"
            />
            <CardContent>
              <ChartContainer config={chartConfig} className="h-36 w-full">
                <BarChart data={data.sessionsByDay} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" vertical={false} />
                  <XAxis 
                    dataKey="label" 
                    tick={{ fontSize: 10 }} 
                    tickLine={false} 
                    axisLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis 
                    tick={{ fontSize: 10 }} 
                    tickLine={false} 
                    axisLine={false}
                    tickFormatter={formatNumber}
                    width={40}
                  />
                  <ChartTooltip 
                    content={<ChartTooltipContent formatter={(value) => Number(value).toLocaleString("pt-BR")} />} 
                  />
                  <Bar
                    dataKey="value"
                    fill="hsl(var(--chart-2))"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Second row: Products + Orders charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Products Chart - Bar */}
        <Card>
          <CardHeaderWithTooltip 
            title="Produtos Vendidos por Dia" 
            tooltip={CHART_TOOLTIPS.productsByDay}
            className="pb-2"
          />
          <CardContent>
            <ChartContainer config={chartConfig} className="h-56 w-full">
              <BarChart data={data.productsByDay} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" vertical={false} />
                <XAxis 
                  dataKey="label" 
                  tick={{ fontSize: 10 }} 
                  tickLine={false} 
                  axisLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis 
                  tick={{ fontSize: 10 }} 
                  tickLine={false} 
                  axisLine={false}
                  tickFormatter={formatNumber}
                  width={40}
                />
                <ChartTooltip 
                  content={<ChartTooltipContent formatter={(value) => Number(value).toLocaleString("pt-BR")} />} 
                />
                <Bar
                  dataKey="value"
                  fill="hsl(var(--chart-4))"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Orders Chart - Line */}
        <Card>
          <CardHeaderWithTooltip 
            title="Pedidos Faturados por Dia" 
            tooltip={CHART_TOOLTIPS.ordersByDay}
            className="pb-2"
          />
          <CardContent>
            <ChartContainer config={chartConfig} className="h-56 w-full">
              <LineChart data={data.ordersByDay} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" vertical={false} />
                <XAxis 
                  dataKey="label" 
                  tick={{ fontSize: 10 }} 
                  tickLine={false} 
                  axisLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis 
                  tick={{ fontSize: 10 }} 
                  tickLine={false} 
                  axisLine={false}
                  tickFormatter={formatNumber}
                  width={40}
                />
                <ChartTooltip 
                  content={<ChartTooltipContent formatter={(value) => Number(value).toLocaleString("pt-BR")} />} 
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="hsl(var(--chart-3))"
                  strokeWidth={2}
                  dot={{ fill: "hsl(var(--chart-3))", r: 2 }}
                  activeDot={{ r: 4 }}
                />
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
    </div>
    </TooltipProvider>
  );
}
