import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Bar, Line, XAxis, YAxis, CartesianGrid, ComposedChart } from "recharts";
import { MonthlyTrendData } from "@/hooks/useMonthlyTrends";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";

interface RevenueDecompositionChartProps {
  data: MonthlyTrendData[];
}

const formatCurrency = (v: number) =>
  `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

export function RevenueDecompositionChart({ data }: RevenueDecompositionChartProps) {
  const [open, setOpen] = useState(false);
  if (!data || data.length === 0) return null;

  // Normalize sessions, convRate, ticket to overlay with revenue
  // We'll use dual Y-axis: left = revenue (bar), right = indexed values
  const chartData = data.map((d) => ({
    month: d.month,
    revenue: d.revenue,
    sessions: d.sessions,
    convRate: d.convRate,
    ticket: d.ticket,
  }));

  const chartConfig = {
    revenue: { label: "Faturamento", color: "hsl(var(--chart-4))" },
    sessions: { label: "Sessões", color: "hsl(var(--chart-1))" },
    convRate: { label: "Conversão (%)", color: "hsl(var(--chart-2))" },
    ticket: { label: "Ticket Médio", color: "hsl(var(--chart-5))" },
  };

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card className="bg-card/50">
        <CollapsibleTrigger asChild>
          <CardHeader className="pb-2 cursor-pointer hover:bg-muted/30 transition-colors">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-foreground/80">
                Decomposição de Receita — Receita = Sessões × Conversão × Ticket
              </CardTitle>
              <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
            </div>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="pb-4">
        <ChartContainer config={chartConfig} className="h-[220px] w-full">
          <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" strokeOpacity={0.5} />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
              tickMargin={8}
            />
            <YAxis
              yAxisId="revenue"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
              tickFormatter={(v) => {
                if (v >= 1000000) return `${(v / 1000000).toFixed(1)}M`;
                if (v >= 1000) return `${(v / 1000).toFixed(0)}k`;
                return v.toString();
              }}
              width={50}
            />
            <YAxis
              yAxisId="sessions"
              orientation="right"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
              tickFormatter={(v) => {
                if (v >= 1000) return `${(v / 1000).toFixed(0)}k`;
                return v.toString();
              }}
              width={40}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value, name) => {
                    if (name === "revenue") return formatCurrency(Number(value));
                    if (name === "sessions") return Number(value).toLocaleString("pt-BR");
                    if (name === "convRate") return `${Number(value).toFixed(2)}%`;
                    if (name === "ticket") return formatCurrency(Number(value));
                    return String(value);
                  }}
                />
              }
            />
            <Bar
              yAxisId="revenue"
              dataKey="revenue"
              fill="hsl(var(--chart-4))"
              fillOpacity={0.3}
              stroke="hsl(var(--chart-4))"
              strokeWidth={1}
              radius={[4, 4, 0, 0]}
            />
            <Line
              yAxisId="sessions"
              type="monotone"
              dataKey="sessions"
              stroke="hsl(var(--chart-1))"
              strokeWidth={2}
              dot={{ r: 2 }}
            />
            <Line
              yAxisId="revenue"
              type="monotone"
              dataKey="ticket"
              stroke="hsl(var(--chart-5))"
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={{ r: 2 }}
            />
          </ComposedChart>
        </ChartContainer>
        <div className="flex items-center justify-center gap-6 mt-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm bg-[hsl(var(--chart-4))] opacity-40" />
            <span>Receita</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-0.5 rounded bg-[hsl(var(--chart-1))]" />
            <span>Sessões</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-0.5 rounded bg-[hsl(var(--chart-5))]" style={{ borderBottom: "2px dashed" }} />
            <span>Ticket</span>
          </div>
        </div>
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
