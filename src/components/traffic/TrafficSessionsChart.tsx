import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { ComposedChart, Area, XAxis, YAxis, CartesianGrid, Legend } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";

export interface SessionsByChannelChartData {
  date: string;
  meta: number;
  google: number;
  organic: number;
  direct: number;
  tiktok: number;
  other: number;
}

interface TrafficSessionsChartProps {
  data: SessionsByChannelChartData[];
  isLoading: boolean;
}

const chartConfig = {
  meta: { label: "Meta Ads", color: "hsl(var(--chart-1))" },
  google: { label: "Google Ads", color: "hsl(var(--chart-2))" },
  organic: { label: "Orgânico", color: "hsl(var(--chart-3))" },
  direct: { label: "Direto", color: "hsl(var(--chart-4))" },
  tiktok: { label: "TikTok", color: "hsl(var(--chart-5))" },
  other: { label: "Outros", color: "hsl(var(--muted-foreground))" },
};

export function TrafficSessionsChart({ data, isLoading }: TrafficSessionsChartProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">Sessões por Canal</CardTitle></CardHeader>
        <CardContent><Skeleton className="h-[300px] w-full" /></CardContent>
      </Card>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">Sessões por Canal</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-[300px] text-muted-foreground">
            Sem dados de sessões disponíveis.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Sessões por Canal</CardTitle></CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <ComposedChart data={data} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
            <defs>
              {Object.entries(chartConfig).map(([key, cfg]) => (
                <linearGradient key={key} id={`color-${key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={cfg.color} stopOpacity={0.4} />
                  <stop offset="95%" stopColor={cfg.color} stopOpacity={0.05} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border/30" />
            <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} className="text-muted-foreground" />
            <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false}
              tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}
              className="text-muted-foreground"
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Legend />
            {Object.entries(chartConfig).map(([key, cfg]) => (
              <Area
                key={key}
                type="monotone"
                dataKey={key}
                name={cfg.label}
                stroke={cfg.color}
                strokeWidth={1.5}
                fill={`url(#color-${key})`}
                stackId="1"
              />
            ))}
          </ComposedChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
