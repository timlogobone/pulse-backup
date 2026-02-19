import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

export interface SessionsByChannelChartData {
  date: string;
  total: number;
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
  total: { label: "Geral", color: "hsl(var(--primary))" },
  meta: { label: "Meta Ads", color: "hsl(var(--channel-meta))" },
  google: { label: "Google Ads", color: "hsl(var(--channel-google))" },
  organic: { label: "Orgânico", color: "hsl(var(--channel-organic))" },
  direct: { label: "Direto", color: "hsl(var(--channel-direct))" },
  tiktok: { label: "TikTok", color: "hsl(var(--channel-tiktok))" },
  other: { label: "Outros", color: "hsl(var(--muted-foreground))" },
};

const allKeys = Object.keys(chartConfig);

export function TrafficSessionsChart({ data, isLoading }: TrafficSessionsChartProps) {
  const [visibleChannels, setVisibleChannels] = useState<Set<string>>(() => new Set(allKeys));

  const allVisible = visibleChannels.size === allKeys.length;

  const toggleChannel = (key: string) => {
    setVisibleChannels((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      // If none left, reactivate the clicked one
      if (next.size === 0) {
        next.add(key);
      }
      return next;
    });
  };

  const showAll = () => setVisibleChannels(new Set(allKeys));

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
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-base">Sessões por Canal</CardTitle>
        {!allVisible && (
          <Button variant="ghost" size="sm" onClick={showAll} className="text-xs h-7">
            Todos
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {/* Custom legend */}
        <div className="flex flex-wrap gap-2 mb-3">
          {allKeys.map((key) => {
            const cfg = chartConfig[key as keyof typeof chartConfig];
            const active = visibleChannels.has(key);
            return (
              <button
                key={key}
                onClick={() => toggleChannel(key)}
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
            {allKeys
              .filter((key) => visibleChannels.has(key))
              .map((key) => {
                const cfg = chartConfig[key as keyof typeof chartConfig];
                if (key === "total") {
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
                }
                return (
                  <Area
                    key={key}
                    type="monotone"
                    dataKey={key}
                    name={cfg.label}
                    stroke={cfg.color}
                    strokeWidth={1.5}
                    fill={`url(#color-${key})`}
                    stackId={allVisible ? "1" : undefined}
                  />
                );
              })}
          </ComposedChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
