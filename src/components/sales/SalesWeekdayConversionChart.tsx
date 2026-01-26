import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList } from "recharts";
import { WeekdayConversionData } from "@/hooks/useSalesAnalysis";

interface SalesWeekdayConversionChartProps {
  weekdayConversionData: WeekdayConversionData[];
  isLoading: boolean;
}

const formatPercent = (value: number) => {
  return `${value.toFixed(2)}%`;
};

const formatShortWeekday = (weekday: string) => {
  const map: Record<string, string> = {
    "Domingo": "Dom",
    "Segunda-Feira": "Seg",
    "Terça-Feira": "Ter",
    "Quarta-Feira": "Qua",
    "Quinta-Feira": "Qui",
    "Sexta-Feira": "Sex",
    "Sábado": "Sáb",
  };
  return map[weekday] || weekday;
};

export function SalesWeekdayConversionChart({ weekdayConversionData, isLoading }: SalesWeekdayConversionChartProps) {
  // Reorder to start from Monday (index 1)
  const chartData = React.useMemo(() => {
    const sorted = [...weekdayConversionData].sort((a, b) => {
      // Monday = 1 -> 0, Tuesday = 2 -> 1, ..., Sunday = 0 -> 6
      const orderA = a.weekdayIndex === 0 ? 6 : a.weekdayIndex - 1;
      const orderB = b.weekdayIndex === 0 ? 6 : b.weekdayIndex - 1;
      return orderA - orderB;
    });
    return sorted.map(d => ({
      ...d,
      shortName: formatShortWeekday(d.weekday),
    }));
  }, [weekdayConversionData]);

  if (isLoading) {
    return (
      <Card className="bg-card/50">
        <CardHeader className="pb-2">
          <Skeleton className="h-5 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[300px] w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">Taxa de Conversão por dia da Semana</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 30, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} vertical={false} />
              <XAxis
                dataKey="shortName"
                stroke="hsl(var(--muted-foreground))"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tickFormatter={formatPercent}
                stroke="hsl(var(--muted-foreground))"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                width={50}
                domain={[0, 'auto']}
              />
              <Tooltip
                cursor={{ fill: "hsl(var(--muted))", opacity: 0.3 }}
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="bg-popover border border-border rounded-lg p-3 shadow-lg">
                        <p className="text-sm font-medium">{data.weekday}</p>
                        <p className="text-sm text-primary">
                          Conversão: {formatPercent(data.convRate)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {data.orders} pedidos / {data.sessions} sessões
                        </p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Bar
                dataKey="convRate"
                fill="hsl(220, 60%, 35%)"
                radius={[4, 4, 0, 0]}
                maxBarSize={60}
              >
                <LabelList
                  dataKey="convRate"
                  position="top"
                  formatter={(value: number) => formatPercent(value)}
                  className="text-[10px] fill-muted-foreground"
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
