import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { PaymentSummary } from "@/hooks/usePaymentFees";

interface FeesDistributionChartProps {
  data: PaymentSummary[];
  isLoading: boolean;
}

const COLORS = [
  'hsl(var(--primary))',
  'hsl(var(--destructive))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
  'hsl(142, 76%, 36%)',
  'hsl(280, 65%, 60%)',
];

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function FeesDistributionChart({ data, isLoading }: FeesDistributionChartProps) {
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

  // Group by method for pie chart
  const byMethod: Record<string, { name: string; value: number; fees: number }> = {};
  for (const item of data) {
    const key = item.methodLabel;
    if (!byMethod[key]) {
      byMethod[key] = { name: key, value: 0, fees: 0 };
    }
    byMethod[key].value += item.revenue;
    byMethod[key].fees += item.feesEstimated;
  }
  
  const chartData = Object.values(byMethod);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Distribuição por Método</CardTitle>
        <CardDescription>Receita e taxas por meio de pagamento</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={90}
                paddingAngle={2}
                dataKey="value"
              >
                {chartData.map((entry, index) => (
                  <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip 
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const item = payload[0].payload;
                  const totalRevenue = chartData.reduce((sum, d) => sum + d.value, 0);
                  const share = totalRevenue > 0 ? (item.value / totalRevenue) * 100 : 0;
                  const feesPct = item.value > 0 ? (item.fees / item.value) * 100 : 0;
                  return (
                    <div className="bg-popover border rounded-lg shadow-lg p-3 text-sm">
                      <p className="font-medium mb-2">{item.name}</p>
                      <div className="space-y-1">
                        <p className="text-muted-foreground">
                          Receita: <span className="text-foreground font-mono">{formatCurrency(item.value)}</span>
                        </p>
                        <p className="text-muted-foreground">
                          Share: <span className="text-foreground font-mono">{share.toFixed(1)}%</span>
                        </p>
                        <p className="text-muted-foreground">
                          Taxas: <span className="text-destructive font-mono font-semibold">{formatCurrency(item.fees)}</span>
                        </p>
                        <p className="text-muted-foreground">
                          Taxa %: <span className="text-foreground font-mono">{feesPct.toFixed(2)}%</span>
                        </p>
                      </div>
                    </div>
                  );
                }}
              />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
