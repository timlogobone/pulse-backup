import React, { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, CartesianGrid, Line, ComposedChart } from "recharts";
import { MonthlyTrendData } from "@/hooks/useMonthlyTrends";
import { ContextualInsightsCard } from "./ContextualInsightsCard";
import { getDaysInMonth } from "date-fns";
import { useApp } from "@/contexts/AppContext";

interface MonthlyTrendsSectionProps {
  data: MonthlyTrendData[] | undefined;
  isLoading: boolean;
}

interface ChartCardProps {
  title: string;
  dataKey: keyof MonthlyTrendData;
  data: MonthlyTrendData[];
  dataWithMA: (MonthlyTrendData & { movingAvg?: number })[];
  formatter?: (value: number) => string;
  color?: string;
}

const formatCurrency = (value: number) => 
  `R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatNumber = (value: number) => 
  value.toLocaleString('pt-BR', { maximumFractionDigits: 0 });

const formatPercent = (value: number) => 
  `${value.toFixed(2)}%`;

const formatDecimal = (value: number) => 
  value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const CHART_CONFIGS = [
  { title: "Sessões", key: "sessions" as const, formatter: formatNumber, color: "hsl(var(--chart-1))" },
  { title: "Vendas/Pedidos", key: "orders" as const, formatter: formatNumber, color: "hsl(var(--chart-2))" },
  { title: "ROAS", key: "roas" as const, formatter: formatDecimal, color: "hsl(var(--chart-3))" },
  { title: "Faturamento", key: "revenue" as const, formatter: formatCurrency, color: "hsl(var(--chart-4))" },
  { title: "Ticket Médio", key: "ticket" as const, formatter: formatCurrency, color: "hsl(var(--chart-5))" },
  { title: "Taxa de Conversão", key: "convRate" as const, formatter: formatPercent, color: "hsl(var(--chart-1))" },
  { title: "CPS", key: "cps" as const, formatter: formatCurrency, color: "hsl(var(--chart-2))" },
  { title: "CPA", key: "cpa" as const, formatter: formatCurrency, color: "hsl(var(--chart-3))" },
  { title: "CAC", key: "cac" as const, formatter: formatCurrency, color: "hsl(var(--chart-4))" },
  { title: "Custo de Mídia", key: "spend" as const, formatter: formatCurrency, color: "hsl(var(--chart-5))" },
];

// Calculate 3-month moving average
function calculateMovingAverage(data: MonthlyTrendData[], key: keyof MonthlyTrendData, windowSize: number = 3) {
  return data.map((item, index) => {
    if (index < windowSize - 1) {
      return { ...item, movingAvg: undefined };
    }
    
    let sum = 0;
    for (let i = 0; i < windowSize; i++) {
      sum += Number(data[index - i][key]) || 0;
    }
    
    return { ...item, movingAvg: sum / windowSize };
  });
}

function ChartCard({ title, dataKey, data, dataWithMA, formatter = formatNumber, color = "hsl(var(--chart-1))" }: ChartCardProps) {
  const chartConfig = {
    [dataKey]: {
      label: title,
      color: color,
    },
    movingAvg: {
      label: "Média Móvel (3m)",
      color: "hsl(var(--primary))",
    },
  };

  return (
    <Card className="bg-card/50">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium text-foreground/80">{title}</CardTitle>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-0.5 rounded" style={{ backgroundColor: color }} />
              <span>Valor</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-0.5 rounded bg-primary" style={{ borderStyle: 'dashed' }} />
              <span>MM 3m</span>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pb-4">
        <ChartContainer config={chartConfig} className="h-[180px] w-full">
          <ComposedChart data={dataWithMA} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={`gradient-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.3} />
                <stop offset="95%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" strokeOpacity={0.5} />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
              tickMargin={8}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
              tickFormatter={(value) => {
                if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
                if (value >= 1000) return `${(value / 1000).toFixed(0)}k`;
                return value.toString();
              }}
              width={45}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value, name) => {
                    if (name === "movingAvg") return `MM 3m: ${formatter(Number(value))}`;
                    return formatter(Number(value));
                  }}
                />
              }
            />
            <Area
              type="monotone"
              dataKey={dataKey}
              stroke={color}
              strokeWidth={2}
              fill={`url(#gradient-${dataKey})`}
            />
            <Line
              type="monotone"
              dataKey="movingAvg"
              stroke="hsl(var(--primary))"
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={false}
              connectNulls={false}
            />
          </ComposedChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

function ChartSkeleton() {
  return (
    <Card className="bg-card/50">
      <CardHeader className="pb-2">
        <Skeleton className="h-4 w-24" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[180px] w-full" />
      </CardContent>
    </Card>
  );
}

export function MonthlyTrendsSection({ data, isLoading }: MonthlyTrendsSectionProps) {
  const { currentAccount } = useApp();
  
  // Memoize moving averages for all metrics
  const dataWithMovingAverages = useMemo(() => {
    if (!data || data.length === 0) return {};
    
    const result: Record<string, (MonthlyTrendData & { movingAvg?: number })[]> = {};
    
    CHART_CONFIGS.forEach(({ key }) => {
      result[key] = calculateMovingAverage(data, key, 3);
    });
    
    return result;
  }, [data]);

  // Build contextual data for monthly trends
  const trendsContextData = useMemo(() => {
    if (!data || data.length === 0) return undefined;
    
    // Current month (last in array)
    const currentMonth = data[data.length - 1];
    
    // Average of last 12 months (excluding current)
    const previousMonths = data.slice(0, -1);
    const avgRevenue = previousMonths.reduce((sum, m) => sum + m.revenue, 0) / (previousMonths.length || 1);
    
    // Current vs average percentage
    const currentMonthVsAvg = avgRevenue > 0 
      ? ((currentMonth.revenue - avgRevenue) / avgRevenue) * 100 
      : 0;
    
    // 3-month trend
    let trend3m = 0;
    if (data.length >= 3) {
      const lastThree = data.slice(-3);
      const changes = [];
      for (let i = 1; i < lastThree.length; i++) {
        if (lastThree[i - 1].revenue > 0) {
          changes.push((lastThree[i].revenue - lastThree[i - 1].revenue) / lastThree[i - 1].revenue * 100);
        }
      }
      trend3m = changes.length > 0 ? changes.reduce((a, b) => a + b, 0) / changes.length : 0;
    }
    
    // Best and worst months
    const sortedByRevenue = [...previousMonths].sort((a, b) => b.revenue - a.revenue);
    const bestMonth = sortedByRevenue[0];
    const worstMonth = sortedByRevenue[sortedByRevenue.length - 1];
    
    return {
      currentMonthVsAvg,
      trend3m,
      bestMonth: bestMonth ? { month: bestMonth.month, revenue: bestMonth.revenue } : undefined,
      worstMonth: worstMonth ? { month: worstMonth.month, revenue: worstMonth.revenue } : undefined,
    };
  }, [data]);

  const currentMonth = data?.[data.length - 1];
  const today = new Date();
  const currentDay = today.getDate();
  const daysInMonth = getDaysInMonth(today);

  if (isLoading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 10 }).map((_, i) => (
          <ChartSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card className="bg-card/50">
        <CardContent className="flex items-center justify-center h-64 text-muted-foreground">
          Nenhum dado disponível para os últimos 12 meses
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Contextual AI Insights Card */}
      <ContextualInsightsCard
        context="monthly-trends"
        year={currentMonth?.year || today.getFullYear()}
        month={currentMonth?.monthNum || today.getMonth() + 1}
        currentDay={currentDay}
        daysInMonth={daysInMonth}
        mtdData={{
          revenue: currentMonth?.revenue || 0,
          spend: currentMonth?.spend || 0,
          sessions: currentMonth?.sessions || 0,
          orders: currentMonth?.orders || 0,
          roas: currentMonth?.roas || null,
          cps: currentMonth?.cps || null,
          convRate: currentMonth?.convRate || null,
          ticket: currentMonth?.ticket || null,
        }}
        contextData={trendsContextData}
        segment={(currentAccount as any)?.segment}
        accountName={(currentAccount as any)?.name}
      />

      {CHART_CONFIGS.map(({ title, key, formatter, color }) => (
        <ChartCard
          key={key}
          title={title}
          dataKey={key}
          data={data}
          dataWithMA={dataWithMovingAverages[key] || data}
          formatter={formatter}
          color={color}
        />
      ))}
    </div>
  );
}