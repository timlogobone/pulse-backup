import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { PlanningRow } from "@/hooks/usePlanningData";
import { formatCurrency } from "@/lib/constants";

interface RevenueProjectionChartProps {
  data: PlanningRow[];
  viewMode: "planned" | "executed" | "compare";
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

export function RevenueProjectionChart({ data, viewMode }: RevenueProjectionChartProps) {
  const chartData = data.map((row) => ({
    name: row.monthName.substring(0, 3),
    month: row.monthName,
    planned: row.planned.revenue,
    executed: row.executed.revenue,
  }));

  return (
    <Card className="glass-card">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center justify-between">
          <span>Projeção de Receita Mensal</span>
          <span className="text-sm font-normal text-muted-foreground">
            {viewMode === "compare" ? "Planejado vs Executado" : viewMode === "planned" ? "Planejado" : "Executado"}
          </span>
        </CardTitle>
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
                tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    formatter={(value, name) => (
                      <span className="tabular-nums">
                        {formatCurrency(Number(value))}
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
