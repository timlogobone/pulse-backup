import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { PieChart, Pie, Cell } from "recharts";
import { BreakdownData } from "@/hooks/useBreakdownAnalysis";
import { Skeleton } from "@/components/ui/skeleton";

interface BreakdownPieChartsProps {
  data: BreakdownData | undefined;
  isLoading: boolean;
}

const CHART_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
  "hsl(210, 70%, 50%)",
  "hsl(180, 70%, 45%)",
  "hsl(260, 60%, 55%)",
];

const chartConfig = {
  value: { label: "Valor" },
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

interface SinglePieChartProps {
  title: string;
  data: { name: string; value: number; percentage: number }[];
}

function SinglePieChart({ title, data }: SinglePieChartProps) {
  if (!data.length) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">{title}</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center h-56">
          <p className="text-muted-foreground text-sm">Sem dados</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col lg:flex-row gap-4 items-center">
          <ChartContainer config={chartConfig} className="h-48 w-48 shrink-0">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={40}
                outerRadius={70}
                paddingAngle={1}
                dataKey="value"
              >
                {data.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                ))}
              </Pie>
              <ChartTooltip 
                content={<ChartTooltipContent formatter={(value) => formatCurrency(Number(value))} />} 
              />
            </PieChart>
          </ChartContainer>
          <div className="flex-1 space-y-1.5 max-h-48 overflow-y-auto w-full">
            {data.slice(0, 8).map((item, index) => (
              <div key={item.name} className="flex items-center justify-between text-xs gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div 
                    className="w-2.5 h-2.5 rounded-full shrink-0" 
                    style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                  />
                  <span className="truncate max-w-[140px]">{item.name}</span>
                </div>
                <span className="text-muted-foreground tabular-nums shrink-0">{item.percentage.toFixed(1)}%</span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function BreakdownPieCharts({ data, isLoading }: BreakdownPieChartsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-64" />
        ))}
      </div>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Análise de Segmentos</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SinglePieChart title="Por Estado" data={data.byState} />
        <SinglePieChart title="Por Método de Pagamento" data={data.byPaymentMethod} />
        <SinglePieChart title="Por Categoria" data={data.bySource} />
      </div>
    </div>
  );
}
