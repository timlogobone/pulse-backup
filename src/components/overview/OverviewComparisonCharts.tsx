import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { OverviewChartData, DailyChartPoint } from "@/hooks/useOverviewCharts";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

interface OverviewComparisonChartsProps {
  data: OverviewChartData | undefined;
  isLoading: boolean;
  comparisonLabel: string | null;
}

const chartConfig = {
  current: { label: "Período Atual", color: "hsl(var(--chart-1))" },
  previous: { label: "Período Anterior", color: "hsl(var(--chart-2))" },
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

function buildComparisonData(
  current: DailyChartPoint[],
  previous: DailyChartPoint[]
): { label: string; current: number; previous: number }[] {
  const maxLen = Math.max(current.length, previous.length);
  const result = [];
  
  for (let i = 0; i < maxLen; i++) {
    result.push({
      label: `Dia ${i + 1}`,
      current: current[i]?.value || 0,
      previous: previous[i]?.value || 0,
    });
  }
  
  return result;
}

interface TrendIndicatorProps {
  current: number;
  previous: number;
  format: "currency" | "number";
}

function TrendIndicator({ current, previous, format }: TrendIndicatorProps) {
  const variation = previous > 0 ? ((current - previous) / previous) * 100 : (current > 0 ? 100 : 0);
  const isPositive = variation > 0;
  const isNegative = variation < 0;
  
  const Icon = isPositive ? TrendingUp : isNegative ? TrendingDown : Minus;
  
  const formatValue = format === "currency" ? formatCurrencyFull : (v: number) => v.toLocaleString("pt-BR");
  
  return (
    <div className="flex items-center gap-3">
      <div className="text-center">
        <p className="text-xs text-muted-foreground mb-1">Atual</p>
        <p className="text-lg font-semibold tabular-nums">{formatValue(current)}</p>
      </div>
      
      <div className={cn(
        "flex items-center gap-1 px-2 py-1 rounded-full text-sm font-medium",
        isPositive && "bg-success/10 text-success",
        isNegative && "bg-destructive/10 text-destructive",
        !isPositive && !isNegative && "bg-muted text-muted-foreground"
      )}>
        <Icon className="h-4 w-4" />
        <span>{isPositive ? "+" : ""}{variation.toFixed(1)}%</span>
      </div>
      
      <div className="text-center">
        <p className="text-xs text-muted-foreground mb-1">Anterior</p>
        <p className="text-lg font-semibold tabular-nums text-muted-foreground">{formatValue(previous)}</p>
      </div>
    </div>
  );
}

export function OverviewComparisonCharts({ data, isLoading, comparisonLabel }: OverviewComparisonChartsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const revenueComparison = buildComparisonData(data.revenueByDay, data.previousRevenueByDay);
  const ordersComparison = buildComparisonData(data.ordersByDay, data.previousOrdersByDay);

  // Calculate totals
  const currentRevenueTotal = data.revenueByDay.reduce((sum, d) => sum + d.value, 0);
  const previousRevenueTotal = data.previousRevenueByDay.reduce((sum, d) => sum + d.value, 0);
  const currentOrdersTotal = data.ordersByDay.reduce((sum, d) => sum + d.value, 0);
  const previousOrdersTotal = data.previousOrdersByDay.reduce((sum, d) => sum + d.value, 0);

  const revenueVariation = previousRevenueTotal > 0 
    ? ((currentRevenueTotal - previousRevenueTotal) / previousRevenueTotal * 100).toFixed(1) 
    : "0";
  const ordersVariation = previousOrdersTotal > 0 
    ? ((currentOrdersTotal - previousOrdersTotal) / previousOrdersTotal * 100).toFixed(1) 
    : "0";

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Comparativo de Períodos</h3>
      
      {/* Summary with Trend Indicators */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-card/50">
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground mb-3">Faturamento Total</p>
            <TrendIndicator 
              current={currentRevenueTotal} 
              previous={previousRevenueTotal} 
              format="currency" 
            />
          </CardContent>
        </Card>
        <Card className="bg-card/50">
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground mb-3">Pedidos Totais</p>
            <TrendIndicator 
              current={currentOrdersTotal} 
              previous={previousOrdersTotal} 
              format="number" 
            />
          </CardContent>
        </Card>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Revenue Comparison */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-medium">
              Faturamento: Atual vs {comparisonLabel.replace("VS ", "")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-48 w-full">
              <BarChart data={revenueComparison} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
                  content={<ChartTooltipContent formatter={(value) => formatCurrency(Number(value))} />} 
                />
                <Legend 
                  wrapperStyle={{ fontSize: 12 }}
                  formatter={(value) => value === 'current' ? 'Período Atual' : 'Período Anterior'}
                />
                <Bar
                  dataKey="current"
                  name="current"
                  fill="hsl(var(--chart-1))"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="previous"
                  name="previous"
                  fill="hsl(var(--chart-2))"
                  radius={[4, 4, 0, 0]}
                  opacity={0.6}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Orders Comparison */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-medium">
              Pedidos: Atual vs {comparisonLabel.replace("VS ", "")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-48 w-full">
              <BarChart data={ordersComparison} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
                  content={<ChartTooltipContent formatter={(value) => formatNumber(Number(value))} />} 
                />
                <Legend 
                  wrapperStyle={{ fontSize: 12 }}
                  formatter={(value) => value === 'current' ? 'Período Atual' : 'Período Anterior'}
                />
                <Bar
                  dataKey="current"
                  name="current"
                  fill="hsl(var(--chart-3))"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="previous"
                  name="previous"
                  fill="hsl(var(--chart-4))"
                  radius={[4, 4, 0, 0]}
                  opacity={0.6}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
