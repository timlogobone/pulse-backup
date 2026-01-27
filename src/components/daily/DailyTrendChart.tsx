import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { CardHeaderWithTooltip } from "@/components/shared/CardHeaderWithTooltip";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  ReferenceLine,
  Area,
  ComposedChart
} from "recharts";
import { TrendingUp } from "lucide-react";
import { DailyKPI } from "@/hooks/useDailyData";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

interface DailyTrendChartProps {
  days: DailyKPI[];
  plannedRevenue?: number;
  daysInMonth: number;
}

const CHART_TOOLTIP = "Visualiza a evolução diária da receita e do ROAS ao longo do mês. A linha tracejada verde indica a meta diária de receita baseada no planejamento mensal.";

export function DailyTrendChart({ days, plannedRevenue, daysInMonth }: DailyTrendChartProps) {
  // Calculate daily target for reference line
  const dailyTarget = plannedRevenue ? plannedRevenue / daysInMonth : 0;

  // Prepare chart data with cumulative values
  const chartData = days.map((day, index) => {
    const date = parseISO(day.date);
    const dayNum = date.getDate();
    
    // Calculate cumulative revenue up to this day
    const cumulativeRevenue = days
      .slice(0, index + 1)
      .reduce((sum, d) => sum + (d.revenue || 0), 0);
    
    // Expected cumulative revenue based on linear progression
    const expectedCumulative = plannedRevenue ? (plannedRevenue / daysInMonth) * dayNum : 0;

    return {
      day: dayNum,
      dayLabel: format(date, "dd/MM", { locale: ptBR }),
      revenue: day.revenue || 0,
      roas: day.roas || 0,
      cumulativeRevenue,
      expectedCumulative,
      spend: day.spend || 0,
    };
  }).filter(d => d.revenue > 0 || d.spend > 0); // Only show days with data

  const formatCurrency = (value: number) => {
    if (value >= 1000) {
      return `R$ ${(value / 1000).toFixed(1)}k`;
    }
    return `R$ ${value.toFixed(0)}`;
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-popover border border-border rounded-lg p-3 shadow-lg">
          <p className="font-medium text-sm mb-2">Dia {label}</p>
          {payload.map((entry: any, index: number) => (
            <div key={index} className="flex items-center gap-2 text-sm">
              <div 
                className="w-2 h-2 rounded-full" 
                style={{ backgroundColor: entry.color }}
              />
              <span className="text-muted-foreground">{entry.name}:</span>
              <span className="tabular-nums font-medium">
                {entry.name === "ROAS" 
                  ? `${entry.value.toFixed(2)}x`
                  : formatCurrency(entry.value)
                }
              </span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <Card className="glass-card">
      <CardHeaderWithTooltip 
        title="Tendência Diária" 
        tooltip={CHART_TOOLTIP}
        icon={<TrendingUp className="h-5 w-5 text-primary" />}
      />
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.5} />
              <XAxis 
                dataKey="day" 
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                axisLine={{ stroke: "hsl(var(--border))" }}
              />
              <YAxis 
                yAxisId="left"
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                axisLine={{ stroke: "hsl(var(--border))" }}
                tickFormatter={formatCurrency}
              />
              <YAxis 
                yAxisId="right"
                orientation="right"
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                axisLine={{ stroke: "hsl(var(--border))" }}
                tickFormatter={(v) => `${v.toFixed(1)}x`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend 
                wrapperStyle={{ paddingTop: "10px" }}
                formatter={(value) => <span className="text-sm text-foreground">{value}</span>}
              />
              
              {/* Revenue Area */}
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="revenue"
                name="Receita"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                fill="url(#colorRevenue)"
              />
              
              {/* Daily Target Reference Line */}
              {dailyTarget > 0 && (
                <ReferenceLine 
                  yAxisId="left"
                  y={dailyTarget} 
                  stroke="hsl(var(--success))" 
                  strokeDasharray="5 5"
                  strokeWidth={2}
                  label={{ 
                    value: `Meta: ${formatCurrency(dailyTarget)}`, 
                    fill: "hsl(var(--success))",
                    fontSize: 11,
                    position: "right"
                  }}
                />
              )}
              
              {/* ROAS Line */}
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="roas"
                name="ROAS"
                stroke="hsl(var(--chart-2))"
                strokeWidth={2}
                dot={{ fill: "hsl(var(--chart-2))", strokeWidth: 0, r: 3 }}
                activeDot={{ r: 5, strokeWidth: 0 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
