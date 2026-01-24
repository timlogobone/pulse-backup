import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartConfig,
} from "@/components/ui/chart";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, ReferenceLine } from "recharts";
import { ChartDataPoint } from "@/hooks/useChartData";
import { Loader2 } from "lucide-react";

interface RoasChartProps {
  data: ChartDataPoint[];
  isLoading?: boolean;
  targetRoas?: number;
  title?: string;
}

const chartConfig: ChartConfig = {
  roas: {
    label: "ROAS",
    color: "hsl(var(--chart-3))",
  },
};

export function RoasChart({ data, isLoading, targetRoas, title = "ROAS Diário" }: RoasChartProps) {
  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const hasData = data.some((d) => d.roas > 0);

  if (!hasData) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">{title}</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
          Sem dados para exibir
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[250px] w-full">
          <AreaChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
            <defs>
              <linearGradient id="roasGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(var(--chart-3))" stopOpacity={0.3} />
                <stop offset="95%" stopColor="hsl(var(--chart-3))" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              className="text-muted-foreground"
            />
            <YAxis
              tick={{ fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value) => `${value.toFixed(1)}x`}
              className="text-muted-foreground"
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value) => (
                    <span>ROAS: {(value as number).toFixed(2)}x</span>
                  )}
                />
              }
            />
            {targetRoas && targetRoas > 0 && (
              <ReferenceLine
                y={targetRoas}
                stroke="hsl(var(--destructive))"
                strokeDasharray="5 5"
                strokeWidth={2}
              />
            )}
            <Area
              type="monotone"
              dataKey="roas"
              stroke="hsl(var(--chart-3))"
              strokeWidth={2}
              fill="url(#roasGradient)"
            />
          </AreaChart>
        </ChartContainer>

        <div className="flex justify-center gap-6 mt-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[hsl(var(--chart-3))]" />
            <span className="text-sm text-muted-foreground">ROAS</span>
          </div>
          {targetRoas && targetRoas > 0 && (
            <div className="flex items-center gap-2">
              <div className="w-8 h-0.5 bg-destructive" style={{ borderStyle: "dashed" }} />
              <span className="text-sm text-muted-foreground">Meta ({targetRoas.toFixed(1)}x)</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
