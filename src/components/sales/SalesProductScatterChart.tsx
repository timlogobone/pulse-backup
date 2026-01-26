import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ZAxis,
} from "recharts";

export interface ProductScatterItem {
  name: string;
  qty: number;
  ticket: number;
  revenue: number;
}

interface SalesProductScatterChartProps {
  data: ProductScatterItem[];
  isLoading: boolean;
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(value);
};

const formatNumber = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 0,
  }).format(value);
};

// Custom tooltip
const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload || !payload.length) return null;
  
  const data = payload[0].payload as ProductScatterItem;
  
  return (
    <div className="bg-popover/95 backdrop-blur-sm border border-border rounded-lg p-3 shadow-lg">
      <p className="font-medium text-sm mb-2 text-foreground max-w-[200px] truncate">{data.name}</p>
      <div className="space-y-1 text-xs">
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Quantidade:</span>
          <span className="font-medium tabular-nums">{formatNumber(data.qty)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Ticket Médio:</span>
          <span className="font-medium tabular-nums">{formatCurrency(data.ticket)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Receita Total:</span>
          <span className="font-medium tabular-nums">{formatCurrency(data.revenue)}</span>
        </div>
      </div>
    </div>
  );
};

// Generate colors based on revenue
const getColor = (revenue: number, maxRevenue: number) => {
  const ratio = maxRevenue > 0 ? revenue / maxRevenue : 0;
  // From blue to purple to pink based on revenue
  const hue = 220 + (ratio * 100); // 220 (blue) to 320 (pink)
  return `hsl(${hue}, 70%, 60%)`;
};

export function SalesProductScatterChart({
  data,
  isLoading,
}: SalesProductScatterChartProps) {
  if (isLoading) {
    return (
      <Card className="bg-card/50">
        <CardHeader className="pb-2">
          <Skeleton className="h-5 w-64" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[350px] w-full" />
        </CardContent>
      </Card>
    );
  }

  const maxRevenue = Math.max(...data.map(d => d.revenue), 1);
  const maxQty = Math.max(...data.map(d => d.qty), 1);

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">Ticket Médio vs Quantidade por Produto</CardTitle>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <div className="h-[350px] flex items-center justify-center text-muted-foreground">
            Sem dados disponíveis
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={350}>
            <ScatterChart margin={{ top: 20, right: 20, bottom: 40, left: 60 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.5} />
              <XAxis 
                type="number" 
                dataKey="qty" 
                name="Quantidade"
                tickFormatter={(v) => formatNumber(v)}
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                axisLine={{ stroke: "hsl(var(--border))" }}
                label={{ 
                  value: "Quantidade Vendida", 
                  position: "insideBottom", 
                  offset: -10,
                  fill: "hsl(var(--muted-foreground))",
                  fontSize: 12
                }}
              />
              <YAxis 
                type="number" 
                dataKey="ticket" 
                name="Ticket"
                tickFormatter={(v) => `R$ ${v.toFixed(0)}`}
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                axisLine={{ stroke: "hsl(var(--border))" }}
                label={{ 
                  value: "Ticket Médio (R$)", 
                  angle: -90, 
                  position: "insideLeft",
                  offset: -10,
                  fill: "hsl(var(--muted-foreground))",
                  fontSize: 12
                }}
              />
              <ZAxis 
                type="number" 
                dataKey="revenue" 
                range={[50, 400]} 
                name="Receita"
              />
              <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: '3 3' }} />
              <Scatter name="Produtos" data={data}>
                {data.map((entry, index) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={getColor(entry.revenue, maxRevenue)}
                    fillOpacity={0.7}
                    stroke={getColor(entry.revenue, maxRevenue)}
                    strokeWidth={1}
                  />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        )}
        <p className="text-xs text-muted-foreground text-center mt-2">
          Tamanho do ponto = Receita Total | Cor = Intensidade da receita
        </p>
      </CardContent>
    </Card>
  );
}
