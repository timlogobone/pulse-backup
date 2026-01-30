import React, { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScatterChart, Scatter, XAxis, YAxis, ZAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from "recharts";
import { CustomerRFV, CLUSTER_LABELS } from "@/hooks/useCustomerIntelligence";
import { Map } from "lucide-react";

interface CustomerRiskMapProps {
  customers: CustomerRFV[];
  onQuadrantClick?: (quadrant: { minR: number; maxR: number; minF: number; maxF: number }) => void;
  isLoading?: boolean;
}

interface ChartPoint {
  x: number; // Recency (days)
  y: number; // Frequency (orders)
  z: number; // Value (LTV) - for bubble size
  color: string;
  cluster: string;
  count: number;
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

export function CustomerRiskMap({ customers, onQuadrantClick, isLoading }: CustomerRiskMapProps) {
  // Aggregate customers into grid cells for performance
  const chartData = useMemo(() => {
    if (customers.length === 0) return [];

    // Create a grid for aggregation
    const grid: Record<string, { customers: CustomerRFV[]; totalValue: number }> = {};
    
    customers.forEach((customer) => {
      // Bucket recency: 0-30, 31-60, 61-90, 91-180, 181+
      const rBucket = 
        customer.days_since_last_order <= 30 ? 15 :
        customer.days_since_last_order <= 60 ? 45 :
        customer.days_since_last_order <= 90 ? 75 :
        customer.days_since_last_order <= 180 ? 135 :
        210;
      
      // Bucket frequency: 1, 2, 3, 4, 5+
      const fBucket = Math.min(customer.total_orders, 5);
      
      const key = `${rBucket}-${fBucket}`;
      if (!grid[key]) {
        grid[key] = { customers: [], totalValue: 0 };
      }
      grid[key].customers.push(customer);
      grid[key].totalValue += customer.total_revenue;
    });

    // Convert to chart points
    const points: ChartPoint[] = [];
    Object.entries(grid).forEach(([key, data]) => {
      const [r, f] = key.split("-").map(Number);
      
      // Determine dominant cluster
      const clusterCounts: Record<string, number> = {};
      data.customers.forEach(c => {
        clusterCounts[c.cluster] = (clusterCounts[c.cluster] || 0) + 1;
      });
      const dominantCluster = Object.entries(clusterCounts)
        .sort((a, b) => b[1] - a[1])[0][0];

      points.push({
        x: r,
        y: f,
        z: Math.sqrt(data.totalValue) * 0.1, // Scale for bubble size
        color: CLUSTER_LABELS[dominantCluster]?.color || CLUSTER_LABELS.outros.color,
        cluster: dominantCluster,
        count: data.customers.length,
      });
    });

    return points;
  }, [customers]);

  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.[0]) return null;
    const data = payload[0].payload as ChartPoint;
    const clusterConfig = CLUSTER_LABELS[data.cluster] || CLUSTER_LABELS.outros;
    
    return (
      <div className="bg-popover border border-border rounded-lg shadow-lg p-3 text-sm">
        <p className="font-medium" style={{ color: data.color }}>{clusterConfig.label}</p>
        <p className="text-foreground/70">{data.count} clientes</p>
        <p className="text-foreground/50">Recência: ~{data.x} dias</p>
        <p className="text-foreground/50">Frequência: {data.y}+ pedidos</p>
      </div>
    );
  };

  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Mapa de Risco</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse h-80 bg-muted rounded" />
        </CardContent>
      </Card>
    );
  }

  if (customers.length === 0) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            <Map className="h-4 w-4 text-primary" />
            Mapa de Risco
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-foreground/50 text-center py-16">
            Atualize a base para visualizar o mapa de risco.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium flex items-center gap-2">
          <Map className="h-4 w-4 text-primary" />
          Mapa de Risco
          <span className="text-xs text-foreground/50 font-normal ml-2">
            Recência × Frequência × Valor
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 20, right: 20, bottom: 40, left: 40 }}>
              <XAxis 
                type="number" 
                dataKey="x" 
                name="Recência" 
                domain={[0, 240]}
                tickFormatter={(v) => `${v}d`}
                label={{ 
                  value: "Recência (dias)", 
                  position: "bottom", 
                  offset: 20,
                  style: { fontSize: 12, fill: "hsl(var(--foreground)/0.6)" }
                }}
                tick={{ fontSize: 11, fill: "hsl(var(--foreground)/0.5)" }}
              />
              <YAxis 
                type="number" 
                dataKey="y" 
                name="Frequência"
                domain={[0, 6]}
                tickFormatter={(v) => `${v}x`}
                label={{ 
                  value: "Frequência (pedidos)", 
                  angle: -90, 
                  position: "left",
                  offset: 20,
                  style: { fontSize: 12, fill: "hsl(var(--foreground)/0.6)" }
                }}
                tick={{ fontSize: 11, fill: "hsl(var(--foreground)/0.5)" }}
              />
              <ZAxis type="number" dataKey="z" range={[50, 500]} />
              <Tooltip content={<CustomTooltip />} />
              
              {/* Quadrant lines */}
              <ReferenceLine x={60} stroke="hsl(var(--border))" strokeDasharray="3 3" />
              <ReferenceLine y={2} stroke="hsl(var(--border))" strokeDasharray="3 3" />
              
              <Scatter data={chartData}>
                {chartData.map((entry, index) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={entry.color} 
                    fillOpacity={0.7}
                    stroke={entry.color}
                    strokeWidth={1}
                  />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </div>

        {/* Quadrant Legend */}
        <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-emerald-500" />
              <span className="text-xs text-foreground/70">
                <strong>Canto superior esquerdo:</strong> VIPs (Alta F, Baixa R)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-blue-500" />
              <span className="text-xs text-foreground/70">
                <strong>Inferior esquerdo:</strong> Novos promissores
              </span>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-orange-500" />
              <span className="text-xs text-foreground/70">
                <strong>Superior direito:</strong> Em risco (Alta F, Alta R)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-500" />
              <span className="text-xs text-foreground/70">
                <strong>Inferior direito:</strong> Perdidos/One-timers
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
