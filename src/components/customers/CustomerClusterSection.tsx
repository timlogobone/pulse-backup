import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ClusterSummary, CLUSTER_LABELS } from "@/hooks/useCustomerIntelligence";
import { PieChart } from "lucide-react";
import { cn } from "@/lib/utils";

interface CustomerClusterSectionProps {
  clusters: ClusterSummary[];
  totalRevenue: number;
  totalCustomers: number;
  onClusterClick?: (cluster: string) => void;
  selectedCluster?: string | null;
  isLoading?: boolean;
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

export function CustomerClusterSection({
  clusters,
  totalRevenue,
  totalCustomers,
  onClusterClick,
  selectedCluster,
  isLoading,
}: CustomerClusterSectionProps) {
  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Segmentação RFV</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-16 bg-muted rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Sort clusters by revenue
  const sortedClusters = [...clusters].sort((a, b) => b.total_revenue - a.total_revenue);

  return (
    <Card className="glass-card">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium flex items-center gap-2">
          <PieChart className="h-4 w-4 text-primary" />
          Segmentação RFV
          <span className="text-xs text-foreground/50 font-normal ml-2">
            Clique para filtrar
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {sortedClusters.map((cluster) => {
          const config = CLUSTER_LABELS[cluster.cluster] || CLUSTER_LABELS.outros;
          const revenuePct = totalRevenue > 0 ? (cluster.total_revenue / totalRevenue) * 100 : 0;
          const customerPct = totalCustomers > 0 ? (cluster.customers_count / totalCustomers) * 100 : 0;
          const isSelected = selectedCluster === cluster.cluster;

          return (
            <button
              key={cluster.cluster}
              onClick={() => onClusterClick?.(cluster.cluster)}
              className={cn(
                "w-full p-3 rounded-lg border transition-all text-left",
                "hover:bg-muted/50",
                isSelected 
                  ? "border-primary bg-primary/5" 
                  : "border-border bg-background/50"
              )}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded-full" 
                    style={{ backgroundColor: config.color }}
                  />
                  <span className="font-medium text-sm">{config.label}</span>
                  <span className="text-xs text-foreground/50">
                    ({cluster.customers_count})
                  </span>
                </div>
                <span className="text-sm font-semibold">
                  {formatCurrency(cluster.total_revenue)}
                </span>
              </div>
              
              <div className="flex items-center gap-4 text-xs text-foreground/60">
                <span>{revenuePct.toFixed(1)}% receita</span>
                <span>{customerPct.toFixed(1)}% clientes</span>
                <span>R̄: {Math.round(cluster.avg_r_days)}d</span>
                <span>F̄: {cluster.avg_f.toFixed(1)}</span>
                <span>V̄: {formatCurrency(cluster.avg_v)}</span>
              </div>

              {/* Revenue bar */}
              <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
                <div 
                  className="h-full rounded-full transition-all"
                  style={{ 
                    width: `${revenuePct}%`,
                    backgroundColor: config.color
                  }}
                />
              </div>
            </button>
          );
        })}

        {/* Legend */}
        <div className="pt-3 border-t">
          <p className="text-xs text-foreground/50 mb-2">Legenda RFV:</p>
          <div className="grid grid-cols-2 gap-1 text-xs text-foreground/60">
            <span><strong>R</strong> = Recência (dias desde última compra)</span>
            <span><strong>F</strong> = Frequência (nº de pedidos)</span>
            <span><strong>V</strong> = Valor (total gasto)</span>
            <span><strong>Score</strong> = 1-5 (5 = melhor)</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
