import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";
import { BreakdownItem } from "@/hooks/useSalesAnalysis";

interface SalesBreakdownChartsProps {
  byState: BreakdownItem[];
  byPaymentMethod: BreakdownItem[];
  byCategory: BreakdownItem[];
  isLoading: boolean;
}

const COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
  "hsl(220, 70%, 50%)",
  "hsl(280, 65%, 60%)",
  "hsl(340, 75%, 55%)",
  "hsl(160, 60%, 45%)",
  "hsl(40, 70%, 50%)",
  "hsl(200, 70%, 55%)",
  "hsl(300, 60%, 50%)",
];

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

interface DonutChartCardProps {
  title: string;
  data: BreakdownItem[];
  isLoading: boolean;
  legendLimit?: number;
}

function DonutChartCard({ title, data, isLoading, legendLimit = 6 }: DonutChartCardProps) {
  if (isLoading) {
    return (
      <Card className="bg-card/50">
        <CardHeader className="pb-2">
          <Skeleton className="h-5 w-32" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[260px] w-full" />
        </CardContent>
      </Card>
    );
  }

  const chartData = data.slice(0, 12);

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[260px]">
          {chartData.length === 0 ? (
            <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
              Sem dados disponíveis
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="40%"
                  innerRadius={45}
                  outerRadius={75}
                  paddingAngle={2}
                  dataKey="value"
                  nameKey="name"
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Legend
                  verticalAlign="bottom"
                  height={60}
                  content={({ payload }) => (
                    <div className="flex flex-wrap justify-center gap-x-2 gap-y-1 mt-2 max-h-[55px] overflow-hidden">
                      {payload?.slice(0, legendLimit).map((entry, index) => (
                        <div key={`legend-${index}`} className="flex items-center gap-1">
                          <div
                            className="w-2 h-2 rounded-full flex-shrink-0"
                            style={{ backgroundColor: entry.color }}
                          />
                          <span className="text-xs text-muted-foreground truncate max-w-[70px]">
                            {entry.value}
                          </span>
                        </div>
                      ))}
                      {(payload?.length || 0) > legendLimit && (
                        <span className="text-xs text-muted-foreground">
                          +{(payload?.length || 0) - legendLimit}
                        </span>
                      )}
                    </div>
                  )}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload as BreakdownItem;
                      return (
                        <div className="bg-popover border border-border rounded-lg p-3 shadow-lg">
                          <p className="text-sm font-medium">{data.name}</p>
                          <p className="text-sm text-primary">{formatCurrency(data.value)}</p>
                          <p className="text-xs text-muted-foreground">{data.percentage.toFixed(1)}%</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function SalesBreakdownCharts({
  byState,
  byPaymentMethod,
  byCategory,
  isLoading,
}: SalesBreakdownChartsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <DonutChartCard title="UF que mais compram" data={byState} isLoading={isLoading} legendLimit={10} />
      <DonutChartCard title="Método de pagamento" data={byPaymentMethod} isLoading={isLoading} legendLimit={5} />
      <DonutChartCard title="Faturamento por Categoria" data={byCategory} isLoading={isLoading} legendLimit={6} />
    </div>
  );
}
