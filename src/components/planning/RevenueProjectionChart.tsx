import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { formatCurrency, formatNumber, MONTH_NAMES } from "@/lib/constants";

// Chart metric definitions
export const CHART_METRICS = [
  { key: "revenue_captured", label: "Receita Captada", format: "currency", group: "Receita" },
  { key: "revenue_billed", label: "Receita Faturada", format: "currency", group: "Receita" },
  { key: "orders_captured", label: "Pedidos Captados", format: "number", group: "Pedidos" },
  { key: "orders_billed", label: "Pedidos Faturados", format: "number", group: "Pedidos" },
  { key: "spend_total", label: "Investimento", format: "currency", group: "Investimento" },
  { key: "sessions_total", label: "Sessões", format: "number", group: "Tráfego" },
  { key: "roas_captured", label: "ROAS Captado", format: "multiplier", group: "Eficiência" },
  { key: "roas_billed", label: "ROAS Faturado", format: "multiplier", group: "Eficiência" },
] as const;

export type ChartMetricKey = typeof CHART_METRICS[number]["key"];

export interface ChartDataPoint {
  month: number;
  monthName: string;
  planned: {
    revenue_captured: number;
    revenue_billed: number;
    orders_captured: number;
    orders_billed: number;
    spend_total: number;
    sessions_total: number;
    roas_captured: number;
    roas_billed: number;
  };
  executed: {
    revenue_captured: number;
    revenue_billed: number;
    orders_captured: number;
    orders_billed: number;
    spend_total: number;
    sessions_total: number;
    roas_captured: number;
    roas_billed: number;
  };
}

interface RevenueProjectionChartProps {
  data: ChartDataPoint[];
  viewMode: "planned" | "executed" | "compare";
  selectedMetric: ChartMetricKey;
  onMetricChange: (metric: ChartMetricKey) => void;
  monthRange: [number, number];
  onMonthRangeChange: (range: [number, number]) => void;
}

const chartConfig = {
  planned: {
    label: "Planejado",
    color: "hsl(var(--chart-1))",
  },
  executed: {
    label: "Executado",
    color: "hsl(var(--chart-2))",
  },
};

function formatValue(value: number, format: string): string {
  switch (format) {
    case "currency":
      return formatCurrency(value);
    case "multiplier":
      return `${value.toFixed(2)}x`;
    case "number":
    default:
      return formatNumber(value, 0);
  }
}

function formatAxisValue(value: number, format: string): string {
  switch (format) {
    case "currency":
      if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
      if (value >= 1000) return `${(value / 1000).toFixed(0)}k`;
      return formatCurrency(value);
    case "multiplier":
      return `${value.toFixed(1)}x`;
    case "number":
    default:
      if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
      if (value >= 1000) return `${(value / 1000).toFixed(0)}k`;
      return formatNumber(value, 0);
  }
}

export function RevenueProjectionChart({
  data,
  viewMode,
  selectedMetric,
  onMetricChange,
  monthRange,
  onMonthRangeChange,
}: RevenueProjectionChartProps) {
  const metricConfig = CHART_METRICS.find((m) => m.key === selectedMetric) || CHART_METRICS[0];

  // Filter data by month range
  const filteredData = data.filter(
    (d) => d.month >= monthRange[0] && d.month <= monthRange[1]
  );

  // Transform data for the chart
  const chartData = filteredData.map((row) => ({
    name: row.monthName.substring(0, 3),
    month: row.monthName,
    planned: row.planned[selectedMetric] || 0,
    executed: row.executed[selectedMetric] || 0,
  }));

  // Month options for selectors
  const monthOptions = MONTH_NAMES.map((name, index) => ({
    value: index + 1,
    label: name.substring(0, 3),
  }));

  return (
    <Card className="glass-card">
      <CardHeader className="pb-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-lg">Projeção Mensal</CardTitle>
          
          <div className="flex flex-wrap items-center gap-2">
            {/* Metric selector */}
            <Select value={selectedMetric} onValueChange={(v) => onMetricChange(v as ChartMetricKey)}>
              <SelectTrigger className="w-[160px] h-8 text-xs bg-secondary/30 border-border/50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-popover">
                {CHART_METRICS.map((metric) => (
                  <SelectItem key={metric.key} value={metric.key} className="text-xs">
                    {metric.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Period selector - Start month */}
            <div className="flex items-center gap-1">
              <Select 
                value={monthRange[0].toString()} 
                onValueChange={(v) => onMonthRangeChange([parseInt(v), monthRange[1]])}
              >
                <SelectTrigger className="w-[70px] h-8 text-xs bg-secondary/30 border-border/50">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover">
                  {monthOptions.map((opt) => (
                    <SelectItem 
                      key={opt.value} 
                      value={opt.value.toString()} 
                      disabled={opt.value > monthRange[1]}
                      className="text-xs"
                    >
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <span className="text-xs text-muted-foreground">até</span>

              {/* Period selector - End month */}
              <Select 
                value={monthRange[1].toString()} 
                onValueChange={(v) => onMonthRangeChange([monthRange[0], parseInt(v)])}
              >
                <SelectTrigger className="w-[70px] h-8 text-xs bg-secondary/30 border-border/50">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover">
                  {monthOptions.map((opt) => (
                    <SelectItem 
                      key={opt.value} 
                      value={opt.value.toString()} 
                      disabled={opt.value < monthRange[0]}
                      className="text-xs"
                    >
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        
        <span className="text-sm font-normal text-muted-foreground">
          {viewMode === "compare" 
            ? "Planejado vs Executado" 
            : viewMode === "planned" 
              ? "Planejado" 
              : "Executado"} — {metricConfig.label}
        </span>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorPlanned" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorExecuted" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis 
                dataKey="name" 
                className="text-xs fill-muted-foreground"
                tick={{ fill: "hsl(var(--muted-foreground))" }}
              />
              <YAxis 
                className="text-xs fill-muted-foreground"
                tick={{ fill: "hsl(var(--muted-foreground))" }}
                tickFormatter={(value) => formatAxisValue(value, metricConfig.format)}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    formatter={(value) => (
                      <span className="tabular-nums">
                        {formatValue(Number(value), metricConfig.format)}
                      </span>
                    )}
                  />
                }
              />
              {(viewMode === "planned" || viewMode === "compare") && (
                <Area
                  type="monotone"
                  dataKey="planned"
                  stroke="hsl(var(--chart-1))"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorPlanned)"
                  name="Planejado"
                />
              )}
              {(viewMode === "executed" || viewMode === "compare") && (
                <Area
                  type="monotone"
                  dataKey="executed"
                  stroke="hsl(var(--chart-2))"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorExecuted)"
                  name="Executado"
                />
              )}
              <Legend />
            </AreaChart>
          </ResponsiveContainer>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
