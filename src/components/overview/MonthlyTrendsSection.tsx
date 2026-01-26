import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, CartesianGrid } from "recharts";
import { MonthlyTrendData } from "@/hooks/useMonthlyTrends";

interface MonthlyTrendsSectionProps {
  data: MonthlyTrendData[] | undefined;
  isLoading: boolean;
}

interface ChartCardProps {
  title: string;
  dataKey: keyof MonthlyTrendData;
  data: MonthlyTrendData[];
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

function ChartCard({ title, dataKey, data, formatter = formatNumber, color = "hsl(var(--chart-1))" }: ChartCardProps) {
  const chartConfig = {
    [dataKey]: {
      label: title,
      color: color,
    },
  };

  return (
    <Card className="bg-card/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-foreground/80">{title}</CardTitle>
      </CardHeader>
      <CardContent className="pb-4">
        <ChartContainer config={chartConfig} className="h-[180px] w-full">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
                  formatter={(value) => formatter(Number(value))}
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
          </AreaChart>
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
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {CHART_CONFIGS.map(({ title, key, formatter, color }) => (
        <ChartCard
          key={key}
          title={title}
          dataKey={key}
          data={data}
          formatter={formatter}
          color={color}
        />
      ))}
    </div>
  );
}
