import React, { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { HelpCircle } from "lucide-react";
import { Tooltip as UITooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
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
  ReferenceLine,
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

const QUADRANT_LABELS = [
  { key: "star", label: "⭐ Estrela", desc: "Alto volume + alto ticket" },
  { key: "volume", label: "📦 Volume", desc: "Alto volume + baixo ticket" },
  { key: "premium", label: "💎 Premium", desc: "Baixo volume + alto ticket" },
  { key: "nicho", label: "🔍 Nicho", desc: "Baixo volume + baixo ticket" },
];

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload || !payload.length) return null;
  
  const data = payload[0].payload as ProductScatterItem;
  
  return (
    <div className="bg-popover/95 backdrop-blur-sm border border-border rounded-lg p-3 shadow-lg">
      <p className="font-medium text-sm mb-2 text-foreground max-w-[280px] break-words leading-tight">{data.name}</p>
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

const getQuadrantColor = (qty: number, ticket: number, medianQty: number, medianTicket: number) => {
  if (qty >= medianQty && ticket >= medianTicket) return "hsl(var(--chart-3))"; // Star - success
  if (qty >= medianQty && ticket < medianTicket) return "hsl(var(--chart-1))"; // Volume - primary
  if (qty < medianQty && ticket >= medianTicket) return "hsl(var(--chart-4))"; // Premium - warning
  return "hsl(var(--muted-foreground))"; // Nicho - muted
};

export function SalesProductScatterChart({
  data,
  isLoading,
}: SalesProductScatterChartProps) {
  const { medianQty, medianTicket } = useMemo(() => {
    if (data.length === 0) return { medianQty: 0, medianTicket: 0 };
    const sortedQty = [...data].sort((a, b) => a.qty - b.qty);
    const sortedTicket = [...data].sort((a, b) => a.ticket - b.ticket);
    const mid = Math.floor(data.length / 2);
    return {
      medianQty: sortedQty[mid]?.qty || 0,
      medianTicket: sortedTicket[mid]?.ticket || 0,
    };
  }, [data]);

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

  return (
    <TooltipProvider>
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-medium">Ticket Médio vs Quantidade por Produto</CardTitle>
            <UITooltip>
              <TooltipTrigger asChild>
                <HelpCircle className="h-4 w-4 text-muted-foreground/50 hover:text-muted-foreground cursor-help" />
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-sm">
                <p className="text-sm font-medium mb-1">Como analisar este gráfico</p>
                <p className="text-xs text-muted-foreground mb-2">
                  Cada ponto é um produto. As linhas tracejadas dividem em 4 quadrantes pela mediana. O tamanho do ponto indica a receita total.
                </p>
                <div className="space-y-1">
                  {QUADRANT_LABELS.map(q => (
                    <p key={q.key} className="text-xs">
                      <span className="font-medium">{q.label}</span>: {q.desc}
                    </p>
                  ))}
                </div>
              </TooltipContent>
            </UITooltip>
          </div>
        </CardHeader>
        <CardContent>
          {data.length === 0 ? (
            <div className="h-[350px] flex items-center justify-center text-muted-foreground">
              Sem dados disponíveis
            </div>
          ) : (
            <>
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
                  {medianQty > 0 && (
                    <ReferenceLine
                      x={medianQty}
                      stroke="hsl(var(--muted-foreground))"
                      strokeDasharray="6 4"
                      strokeOpacity={0.5}
                    />
                  )}
                  {medianTicket > 0 && (
                    <ReferenceLine
                      y={medianTicket}
                      stroke="hsl(var(--muted-foreground))"
                      strokeDasharray="6 4"
                      strokeOpacity={0.5}
                    />
                  )}
                  <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: '3 3' }} />
                  <Scatter name="Produtos" data={data}>
                    {data.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={getQuadrantColor(entry.qty, entry.ticket, medianQty, medianTicket)}
                        fillOpacity={0.7}
                        stroke={getQuadrantColor(entry.qty, entry.ticket, medianQty, medianTicket)}
                        strokeWidth={1}
                      />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
              {/* Quadrant legend */}
              <div className="flex flex-wrap items-center justify-center gap-4 mt-3 text-xs">
                {QUADRANT_LABELS.map(q => (
                  <span key={q.key} className="text-muted-foreground">{q.label}</span>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
