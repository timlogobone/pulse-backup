import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { DailySalesData } from "@/hooks/useSalesAnalysis";

interface SalesTicketChartProps {
  dailyData: DailySalesData[];
  comparisonLabel: string;
  isLoading: boolean;
}

const formatCurrency = (value: number) => {
  return `R$ ${value.toFixed(0)}`;
};

const formatFullCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
};

export function SalesTicketChart({ dailyData, comparisonLabel, isLoading }: SalesTicketChartProps) {
  // Calculate moving average for comparison
  const dataWithMA = React.useMemo(() => {
    return dailyData.map((item, index) => {
      const window = dailyData.slice(Math.max(0, index - 6), index + 1);
      const avgTicket = window.reduce((sum, d) => sum + d.ticket, 0) / window.length;
      return {
        ...item,
        ticketMA: avgTicket,
      };
    });
  }, [dailyData]);

  if (isLoading) {
    return (
      <Card className="bg-card/50">
        <CardHeader className="pb-2">
          <Skeleton className="h-5 w-40" />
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
        <CardTitle className="text-base font-medium">Ticket por pedido</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={dataWithMA} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="ticketGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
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
                tickFormatter={formatCurrency}
                stroke="hsl(var(--muted-foreground))"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                width={70}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-popover border border-border rounded-lg p-3 shadow-lg">
                        <p className="text-sm font-medium mb-1">
                          {format(parseISO(label), "dd 'de' MMMM", { locale: ptBR })}
                        </p>
                        <p className="text-sm text-[hsl(var(--chart-2))]">
                          Ticket: {formatFullCurrency(payload[0].value as number)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Média 7d: {formatFullCurrency(payload[1]?.value as number || 0)}
                        </p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend
                verticalAlign="top"
                height={36}
                formatter={(value) => (
                  <span className="text-xs text-muted-foreground">
                    {value === "ticket" ? "Ticket Diário" : "Média 7 dias"}
                  </span>
                )}
              />
              <Area
                type="monotone"
                dataKey="ticket"
                stroke="hsl(var(--chart-2))"
                strokeWidth={2}
                fill="url(#ticketGradient)"
                name="ticket"
              />
              <Line
                type="monotone"
                dataKey="ticketMA"
                stroke="hsl(var(--muted-foreground))"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
                name="ticketMA"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
