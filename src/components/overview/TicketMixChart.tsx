import React, { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Bar, Line, XAxis, YAxis, CartesianGrid, ComposedChart } from "recharts";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { subMonths, startOfMonth, endOfMonth, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";

const RANGES = [
  { key: "r0_100", label: "0-100", min: 0, max: 100 },
  { key: "r100_250", label: "100-250", min: 100, max: 250 },
  { key: "r250_500", label: "250-500", min: 250, max: 500 },
  { key: "r500_1000", label: "500-1k", min: 500, max: 1000 },
  { key: "r1000_plus", label: "1k+", min: 1000, max: Infinity },
];

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

interface MonthlyTicketData {
  month: string;
  median: number;
  [key: string]: number | string;
}

function useTicketMixData() {
  const { currentAccount } = useApp();
  const accountId = currentAccount?.id;

  return useQuery({
    queryKey: ["ticket-mix-monthly", accountId],
    queryFn: async (): Promise<MonthlyTicketData[]> => {
      if (!accountId) return [];

      const today = new Date();
      const startDate = startOfMonth(subMonths(today, 11));
      const endDate = endOfMonth(today);

      // Fetch orders with pagination
      const PAGE_SIZE = 1000;
      let allOrders: { total: number; order_date: string }[] = [];
      let from = 0;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from("ecommerce_orders")
          .select("total, order_date")
          .eq("account_id", accountId)
          .eq("is_paid", true)
          .gte("order_date", startDate.toISOString())
          .lte("order_date", endDate.toISOString())
          .range(from, from + PAGE_SIZE - 1);

        if (error) { console.error(error); break; }
        if (data && data.length > 0) {
          allOrders = allOrders.concat(data as { total: number; order_date: string }[]);
          from += PAGE_SIZE;
          hasMore = data.length === PAGE_SIZE;
        } else {
          hasMore = false;
        }
      }

      if (allOrders.length === 0) return [];

      // Group by month
      const monthMap = new Map<string, number[]>();
      for (const order of allOrders) {
        const d = new Date(order.order_date);
        const key = format(d, "MMM/yy", { locale: ptBR });
        if (!monthMap.has(key)) monthMap.set(key, []);
        monthMap.get(key)!.push(Number(order.total) || 0);
      }

      // Generate 12 months in order
      const result: MonthlyTicketData[] = [];
      for (let i = 0; i < 12; i++) {
        const d = subMonths(today, 11 - i);
        const monthLabel = format(startOfMonth(d), "MMM/yy", { locale: ptBR });
        const orders = monthMap.get(monthLabel) || [];
        const total = orders.length;

        const row: MonthlyTicketData = { month: monthLabel, median: 0 };

        // Calculate range percentages
        RANGES.forEach((range) => {
          const count = orders.filter((v) =>
            range.max === Infinity ? v >= range.min : v >= range.min && v < range.max
          ).length;
          row[range.key] = total > 0 ? (count / total) * 100 : 0;
        });

        // Median
        if (orders.length > 0) {
          const sorted = [...orders].sort((a, b) => a - b);
          const mid = Math.floor(sorted.length / 2);
          row.median = sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
        }

        result.push(row);
      }

      return result;
    },
    enabled: !!accountId,
    staleTime: 5 * 60 * 1000,
  });
}

export function TicketMixChart() {
  const [open, setOpen] = useState(false);
  const { data, isLoading } = useTicketMixData();

  if (isLoading) {
    return (
      <Card className="bg-card/50">
        <CardHeader className="pb-2">
          <Skeleton className="h-4 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[220px] w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!data || data.length === 0) return null;

  const chartConfig: Record<string, { label: string; color: string }> = {};
  RANGES.forEach((r, i) => {
    chartConfig[r.key] = { label: `R$ ${r.label}`, color: COLORS[i] };
  });
  chartConfig.median = { label: "Ticket Mediano", color: "hsl(var(--primary))" };

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card className="bg-card/50">
        <CollapsibleTrigger asChild>
          <CardHeader className="pb-2 cursor-pointer hover:bg-muted/30 transition-colors">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-foreground/80">
                Mix de Ticket por Mês — Distribuição de Faixas (%) + Ticket Mediano
              </CardTitle>
              <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
            </div>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="pb-4">
        <ChartContainer config={chartConfig} className="h-[220px] w-full">
          <ComposedChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" strokeOpacity={0.5} />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
              tickMargin={8}
            />
            <YAxis
              yAxisId="pct"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
              tickFormatter={(v) => `${v}%`}
              width={40}
              domain={[0, 100]}
            />
            <YAxis
              yAxisId="median"
              orientation="right"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
              tickFormatter={(v) => `R$${v}`}
              width={50}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value, name) => {
                    if (name === "median") return `R$ ${Number(value).toFixed(0)}`;
                    return `${Number(value).toFixed(1)}%`;
                  }}
                />
              }
            />
            {RANGES.map((r, i) => (
              <Bar
                key={r.key}
                yAxisId="pct"
                dataKey={r.key}
                stackId="ticket"
                fill={COLORS[i]}
                fillOpacity={0.8}
              />
            ))}
            <Line
              yAxisId="median"
              type="monotone"
              dataKey="median"
              stroke="hsl(var(--primary))"
              strokeWidth={2}
              dot={{ r: 3, fill: "hsl(var(--primary))" }}
            />
          </ComposedChart>
        </ChartContainer>
        <div className="flex flex-wrap items-center justify-center gap-4 mt-2 text-xs text-muted-foreground">
          {RANGES.map((r, i) => (
            <div key={r.key} className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: COLORS[i], opacity: 0.8 }} />
              <span>R$ {r.label}</span>
            </div>
          ))}
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-0.5 rounded bg-primary" />
            <span>Mediano</span>
          </div>
        </div>
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
