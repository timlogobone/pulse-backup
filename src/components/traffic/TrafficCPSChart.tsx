import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { LineChart, Line, XAxis, YAxis, CartesianGrid } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

export interface CPSByDayData {
  date: string;
  cpsGeral: number;
  cpsMeta: number;
  cpsGoogle: number;
  cpsTiktok: number;
}

interface TrafficCPSChartProps {
  data: CPSByDayData[];
  isLoading: boolean;
}

const chartConfig = {
  cpsGeral: { label: "CPS Geral", color: "hsl(var(--primary))" },
  cpsMeta: { label: "CPS Meta", color: "hsl(var(--channel-meta))" },
  cpsGoogle: { label: "CPS Google", color: "hsl(var(--channel-google))" },
  cpsTiktok: { label: "CPS TikTok", color: "hsl(var(--channel-tiktok))" },
};

const allKeys = Object.keys(chartConfig) as (keyof typeof chartConfig)[];

const fmtCurrency = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 }).format(v);

export function TrafficCPSChart({ data, isLoading }: TrafficCPSChartProps) {
  const [visibleLines, setVisibleLines] = useState<Set<string>>(() => new Set(allKeys));

  const allVisible = visibleLines.size === allKeys.length;

  const toggleLine = (key: string) => {
    setVisibleLines((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      if (next.size === 0) {
        next.add(key);
      }
      return next;
    });
  };

  const showAll = () => setVisibleLines(new Set(allKeys));

  if (isLoading) {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">CPS Diário</CardTitle></CardHeader>
        <CardContent><Skeleton className="h-[300px] w-full" /></CardContent>
      </Card>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">CPS Diário</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-[300px] text-muted-foreground">
            Sem dados de CPS disponíveis.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-base">CPS Diário</CardTitle>
        {!allVisible && (
          <Button variant="ghost" size="sm" onClick={showAll} className="text-xs h-7">
            Todos
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {/* Toggle legend */}
        <div className="flex flex-wrap gap-2 mb-3">
          {allKeys.map((key) => {
            const cfg = chartConfig[key];
            const active = visibleLines.has(key);
            return (
              <button
                key={key}
                onClick={() => toggleLine(key)}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium transition-opacity cursor-pointer border border-border/50 ${
                  active ? "opacity-100" : "opacity-40 line-through"
                }`}
              >
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: cfg.color }}
                />
                {cfg.label}
              </button>
            );
          })}
        </div>

        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <LineChart data={data} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border/30" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              className="text-muted-foreground"
            />
            <YAxis
              tick={{ fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `R$${v.toFixed(2)}`}
              className="text-muted-foreground"
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value) => fmtCurrency(Number(value))}
                />
              }
            />
            {allKeys
              .filter((key) => visibleLines.has(key))
              .map((key) => {
                const cfg = chartConfig[key];
                return (
                  <Line
                    key={key}
                    type="monotone"
                    dataKey={key}
                    name={cfg.label}
                    stroke={cfg.color}
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4 }}
                  />
                );
              })}
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
