import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartConfig,
} from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import { WeeklyChartData } from "@/hooks/useChartData";
import { Loader2 } from "lucide-react";

interface WeeklyComparisonChartProps {
  data: WeeklyChartData[];
  isLoading?: boolean;
  title?: string;
}

const chartConfig: ChartConfig = {
  real: {
    label: "Real",
    color: "hsl(var(--chart-1))",
  },
  projected: {
    label: "Projetado",
    color: "hsl(var(--muted-foreground))",
  },
};

export function WeeklyComparisonChart({ data, isLoading, title = "Real vs Projetado por Semana" }: WeeklyComparisonChartProps) {
  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const hasData = data.some((d) => d.real > 0 || d.projected > 0);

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
          <BarChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" vertical={false} />
            <XAxis
              dataKey="week"
              tick={{ fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              className="text-muted-foreground"
            />
            <YAxis
              tick={{ fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value) =>
                new Intl.NumberFormat("pt-BR", {
                  notation: "compact",
                  compactDisplay: "short",
                }).format(value)
              }
              className="text-muted-foreground"
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value, name) => (
                    <span>
                      {name === "real" ? "Real: " : "Projetado: "}
                      {new Intl.NumberFormat("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      }).format(value as number)}
                    </span>
                  )}
                />
              }
            />
            <Bar
              dataKey="projected"
              fill="var(--color-projected)"
              radius={[4, 4, 0, 0]}
              opacity={0.5}
            />
            <Bar
              dataKey="real"
              fill="var(--color-real)"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ChartContainer>

        <div className="flex justify-center gap-6 mt-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-sm bg-[hsl(var(--chart-1))]" />
            <span className="text-sm text-muted-foreground">Real</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-sm bg-muted-foreground opacity-50" />
            <span className="text-sm text-muted-foreground">Projetado</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
