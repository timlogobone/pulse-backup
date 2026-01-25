import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend } from "recharts";
import { CustomerAnalysisData } from "@/hooks/useCustomerAnalysis";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, UserPlus } from "lucide-react";

interface CustomerAnalysisSectionProps {
  data: CustomerAnalysisData | undefined;
  isLoading: boolean;
}

const COLORS = {
  new: "hsl(var(--chart-1))",
  returning: "hsl(var(--chart-2))",
};

const chartConfig = {
  new: { label: "Novos", color: COLORS.new },
  returning: { label: "Recorrentes", color: COLORS.returning },
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function CustomerAnalysisSection({ data, isLoading }: CustomerAnalysisSectionProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const pieData = [
    { name: "Novos", value: data.newCustomers.revenue, pct: data.newCustomersPct },
    { name: "Recorrentes", value: data.returningCustomers.revenue, pct: data.returningCustomersPct },
  ];

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Análise de Clientes</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* New Customers Card */}
        <Card className="bg-chart-1/10 border-chart-1/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <UserPlus className="h-4 w-4 text-chart-1" />
              <span className="text-sm font-medium">Clientes Novos</span>
            </div>
            <div className="space-y-2">
              <div>
                <p className="text-xs text-muted-foreground">Faturamento</p>
                <p className="text-lg font-bold tabular-nums">{formatCurrency(data.newCustomers.revenue)}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-xs text-muted-foreground">Pedidos</p>
                  <p className="text-sm font-semibold tabular-nums">{data.newCustomers.orders}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Ticket</p>
                  <p className="text-sm font-semibold tabular-nums">{formatCurrency(data.newCustomers.avgTicket)}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Returning Customers Card */}
        <Card className="bg-chart-2/10 border-chart-2/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <Users className="h-4 w-4 text-chart-2" />
              <span className="text-sm font-medium">Clientes Recorrentes</span>
            </div>
            <div className="space-y-2">
              <div>
                <p className="text-xs text-muted-foreground">Faturamento</p>
                <p className="text-lg font-bold tabular-nums">{formatCurrency(data.returningCustomers.revenue)}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-xs text-muted-foreground">Pedidos</p>
                  <p className="text-sm font-semibold tabular-nums">{data.returningCustomers.orders}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Ticket</p>
                  <p className="text-sm font-semibold tabular-nums">{formatCurrency(data.returningCustomers.avgTicket)}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Pie Chart */}
        <Card className="lg:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-medium">Distribuição de Receita</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-40 w-full">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={60}
                  paddingAngle={2}
                  dataKey="value"
                  label={({ name, pct }) => `${name}: ${pct.toFixed(1)}%`}
                  labelLine={false}
                >
                  <Cell fill={COLORS.new} />
                  <Cell fill={COLORS.returning} />
                </Pie>
                <ChartTooltip 
                  content={<ChartTooltipContent formatter={(value) => formatCurrency(Number(value))} />} 
                />
              </PieChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
