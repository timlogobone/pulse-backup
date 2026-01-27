import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { BreakdownItem, WeekdayItem } from "@/hooks/useSalesAnalysis";
import { HelpCircle } from "lucide-react";
import { Tooltip as UITooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";

interface SalesBreakdownChartsProps {
  byState: BreakdownItem[];
  byPaymentMethod: BreakdownItem[];
  byCategory: BreakdownItem[];
  byWeekday?: WeekdayItem[];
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

const CHART_TOOLTIPS: Record<string, string> = {
  "UF que mais compram": "Distribuição do faturamento por estado (UF) de entrega. Mostra os estados que mais contribuem para a receita.",
  "Método de pagamento": "Distribuição do faturamento por método de pagamento (Cartão, Boleto, Pix, etc.). Importante para análise de custos de processamento.",
  "Faturamento por Categoria": "Distribuição do faturamento por categoria de produto. Identifica as categorias mais rentáveis.",
  "Faturamento por Dia da Semana": "Distribuição do faturamento por dia da semana. Ajuda a identificar os melhores dias para campanhas.",
};

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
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
          <Skeleton className="h-[320px] w-full" />
        </CardContent>
      </Card>
    );
  }

  const chartData = data.slice(0, 12);
  const total = chartData.reduce((sum, item) => sum + item.value, 0);

  return (
    <TooltipProvider>
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-medium">{title}</CardTitle>
            {CHART_TOOLTIPS[title] && (
              <UITooltip>
                <TooltipTrigger asChild>
                  <HelpCircle className="h-4 w-4 text-muted-foreground/50 hover:text-muted-foreground cursor-help" />
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs">
                  <p className="text-sm">{CHART_TOOLTIPS[title]}</p>
                </TooltipContent>
              </UITooltip>
            )}
          </div>
        </CardHeader>
        <CardContent>
        <div className="h-[320px]">
          {chartData.length === 0 ? (
            <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
              Sem dados disponíveis
            </div>
          ) : (
            <div className="flex flex-col lg:flex-row gap-4 h-full">
              {/* Chart */}
              <div className="flex-shrink-0 h-[180px] lg:h-full lg:w-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="value"
                      nameKey="name"
                    >
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const item = payload[0].payload as BreakdownItem;
                          return (
                            <div className="bg-popover border border-border rounded-lg p-3 shadow-lg">
                              <p className="text-sm font-medium">{item.name}</p>
                              <p className="text-sm text-primary">{formatCurrency(item.value)}</p>
                              <p className="text-xs text-muted-foreground">{item.percentage.toFixed(1)}%</p>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Legend */}
              <div className="flex-1 flex flex-col justify-center gap-1.5 overflow-hidden">
                {chartData.slice(0, legendLimit).map((item, index) => (
                  <div key={`legend-${index}`} className="flex items-center gap-2 min-w-0">
                    <div
                      className="w-3 h-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: COLORS[index % COLORS.length] }}
                    />
                    <span className="text-xs text-foreground truncate flex-1 max-w-[120px]" title={item.name}>
                      {item.name}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums flex-shrink-0">
                      {item.percentage.toFixed(1)}%
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums flex-shrink-0 hidden sm:block">
                      {formatCurrency(item.value)}
                    </span>
                  </div>
                ))}
                {chartData.length > legendLimit && (
                  <div className="text-xs text-muted-foreground mt-1">
                    +{chartData.length - legendLimit} outros
                  </div>
                )}
                <div className="mt-2 pt-2 border-t border-border/50">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-foreground">Total</span>
                    <span className="text-xs font-medium text-foreground tabular-nums">
                      {formatCurrency(total)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
    </TooltipProvider>
  );
}

export function SalesBreakdownCharts({
  byState,
  byPaymentMethod,
  byCategory,
  byWeekday,
  isLoading,
}: SalesBreakdownChartsProps) {
  // Convert byWeekday to BreakdownItem format
  const weekdayBreakdown: BreakdownItem[] = React.useMemo(() => {
    if (!byWeekday || byWeekday.length === 0) return [];
    const total = byWeekday.reduce((sum, w) => sum + w.revenue, 0);
    return byWeekday
      .filter(w => w.revenue > 0)
      .map(w => ({
        name: w.weekday,
        value: w.revenue,
        percentage: total > 0 ? (w.revenue / total) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [byWeekday]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <DonutChartCard title="UF que mais compram" data={byState} isLoading={isLoading} legendLimit={10} />
      <DonutChartCard title="Método de pagamento" data={byPaymentMethod} isLoading={isLoading} legendLimit={5} />
      <DonutChartCard title="Faturamento por Categoria" data={byCategory} isLoading={isLoading} legendLimit={6} />
      <DonutChartCard title="Faturamento por Dia da Semana" data={weekdayBreakdown} isLoading={isLoading} legendLimit={7} />
    </div>
  );
}
