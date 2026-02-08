import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { DailyFees } from "@/hooks/usePaymentFees";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

interface FeesTimeChartProps {
  data: DailyFees[];
  isLoading: boolean;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function FeesTimeChart({ data, isLoading }: FeesTimeChartProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
    );
  }

  const chartData = data.map(d => ({
    ...d,
    dateLabel: format(parseISO(d.date), "dd/MM", { locale: ptBR }),
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Evolução de Taxas</CardTitle>
        <CardDescription>Taxas estimadas por dia</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="feeGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--destructive))" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="hsl(var(--destructive))" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis 
                dataKey="dateLabel" 
                tick={{ fontSize: 11 }}
                className="text-muted-foreground"
              />
              <YAxis 
                tickFormatter={(v) => formatCurrency(v)}
                tick={{ fontSize: 11 }}
                className="text-muted-foreground"
                width={90}
              />
              <Tooltip 
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  const item = payload[0].payload as DailyFees & { dateLabel: string };
                  return (
                    <div className="bg-popover border rounded-lg shadow-lg p-3 text-sm">
                      <p className="font-medium mb-2">{format(parseISO(item.date), "dd 'de' MMMM", { locale: ptBR })}</p>
                      <div className="space-y-1">
                        <p className="text-muted-foreground">
                          Receita: <span className="text-foreground font-mono">{formatCurrency(item.revenue)}</span>
                        </p>
                        <p className="text-muted-foreground">
                          Taxas: <span className="text-destructive font-mono font-semibold">{formatCurrency(item.fees)}</span>
                        </p>
                        <p className="text-muted-foreground">
                          Taxa %: <span className="text-foreground font-mono">{item.feesPct.toFixed(2)}%</span>
                        </p>
                        <p className="text-muted-foreground">
                          Pedidos: <span className="text-foreground font-mono">{item.ordersCount}</span>
                        </p>
                      </div>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="fees"
                stroke="hsl(var(--destructive))"
                strokeWidth={2}
                fill="url(#feeGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
