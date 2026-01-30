import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ClusterSummary, CLUSTER_LABELS } from "@/hooks/useCustomerIntelligence";
import { PieChart, Info } from "lucide-react";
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
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};

const CLUSTER_TOOLTIPS: Record<string, string> = {
  vip: "Clientes com alta frequência, alto valor e compra recente. São os mais valiosos. Foque em retenção e exclusividade.",
  ativo_recorrente: "Clientes com 2+ pedidos e compra recente. Potenciais VIPs. Incentive aumento de frequência e ticket.",
  novo_promissor: "Clientes novos com boa recência. Janela crítica para 2ª compra. Priorize campanhas de ativação.",
  em_risco: "Clientes recorrentes afastando-se (60-90 dias sem compra). Alto valor de recuperação. Campanha de winback urgente.",
  perdido: "Clientes inativos há mais de 90 dias. Recuperação difícil mas possível com ofertas agressivas.",
  one_timer_sumindo: "Clientes que compraram 1x e estão sumindo (30-90 dias). Precisam de estímulo para 2ª compra.",
  outros: "Clientes que não se encaixam nos clusters principais. Analisar caso a caso.",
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
    <TooltipProvider>
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <PieChart className="h-4 w-4 text-primary" />
            <CardTitle className="text-base font-medium">Segmentação RFV</CardTitle>
            <span className="text-xs text-foreground/50 font-normal">
              Clique para filtrar
            </span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-4 w-4 text-foreground/40 cursor-help ml-auto" />
              </TooltipTrigger>
              <TooltipContent side="left" className="max-w-sm text-sm">
                <p className="font-medium mb-1">Segmentação RFV:</p>
                <p className="mb-2">Clientes agrupados por comportamento usando 3 dimensões:</p>
                <p className="text-foreground/70"><strong>R (Recência):</strong> Dias desde última compra</p>
                <p className="text-foreground/70"><strong>F (Frequência):</strong> Número de pedidos</p>
                <p className="text-foreground/70"><strong>V (Valor):</strong> Total gasto</p>
                <p className="mt-2 text-foreground/60">Clique em um cluster para ver os clientes.</p>
              </TooltipContent>
            </Tooltip>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {sortedClusters.map((cluster) => {
            const config = CLUSTER_LABELS[cluster.cluster] || CLUSTER_LABELS.outros;
            const revenuePct = totalRevenue > 0 ? (cluster.total_revenue / totalRevenue) * 100 : 0;
            const customerPct = totalCustomers > 0 ? (cluster.customers_count / totalCustomers) * 100 : 0;
            const isSelected = selectedCluster === cluster.cluster;
            const tooltip = CLUSTER_TOOLTIPS[cluster.cluster] || CLUSTER_TOOLTIPS.outros;

            return (
              <Tooltip key={cluster.cluster}>
                <TooltipTrigger asChild>
                  <button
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
                        <span className="text-xs text-foreground/50 tabular-nums">
                          ({cluster.customers_count.toLocaleString("pt-BR")})
                        </span>
                      </div>
                      <span className="text-sm font-semibold tabular-nums">
                        {formatCurrency(cluster.total_revenue)}
                      </span>
                    </div>
                    
                    <div className="flex items-center gap-4 text-xs text-foreground/60">
                      <span className="tabular-nums">{revenuePct.toFixed(1)}% receita</span>
                      <span className="tabular-nums">{customerPct.toFixed(1)}% clientes</span>
                      <span className="tabular-nums">R̄: {Math.round(cluster.avg_r_days)}d</span>
                      <span className="tabular-nums">F̄: {cluster.avg_f.toFixed(1)}</span>
                      <span className="tabular-nums">V̄: {formatCurrency(cluster.avg_v)}</span>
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
                </TooltipTrigger>
                <TooltipContent side="left" className="max-w-xs text-sm">
                  <p>{tooltip}</p>
                </TooltipContent>
              </Tooltip>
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
    </TooltipProvider>
  );
}
