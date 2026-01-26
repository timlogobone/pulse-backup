import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Dot } from "recharts";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ConversionData } from "@/hooks/useSalesAnalysis";

interface SalesConversionChartProps {
  dailyConversionData: ConversionData[];
  isLoading: boolean;
}

const formatPercent = (value: number) => {
  return `${value.toFixed(2)}%`;
};

export function SalesConversionChart({ dailyConversionData, isLoading }: SalesConversionChartProps) {
  if (isLoading) {
    return (
      <Card className="bg-card/50">
        <CardHeader className="pb-2">
          <Skeleton className="h-5 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[280px] w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">Taxa de conversão por dia</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={dailyConversionData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="conversionGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--chart-5))" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(var(--chart-5))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
              <XAxis
                dataKey="date"
                tickFormatter={(value) => format(parseISO(value), "dd/MM", { locale: ptBR })}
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
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload as ConversionData;
                    return (
                      <div className="bg-popover border border-border rounded-lg p-3 shadow-lg">
                        <p className="text-sm font-medium mb-1">
                          {format(parseISO(label), "dd 'de' MMMM", { locale: ptBR })}
                        </p>
                        <p className="text-sm text-[hsl(var(--chart-5))]">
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
              <Area
                type="monotone"
                dataKey="convRate"
                stroke="hsl(var(--chart-5))"
                strokeWidth={2}
                fill="url(#conversionGradient)"
                dot={(props) => {
                  const { cx, cy, payload } = props;
                  if (payload.convRate > 0) {
                    return (
                      <Dot
                        key={`dot-${payload.date}`}
                        cx={cx}
                        cy={cy}
                        r={3}
                        fill="hsl(var(--chart-5))"
                        stroke="hsl(var(--background))"
                        strokeWidth={1}
                      />
                    );
                  }
                  return <g key={`empty-${payload.date}`} />;
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
