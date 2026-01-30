import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import { useCohortAnalysis } from "@/hooks/useCohortAnalysis";
import { useCustomerIntelligence } from "@/hooks/useCustomerIntelligence";
import { CohortHeatmap, SurvivalCurve, CohortLTVChart } from "@/components/cohort";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function CohortPage() {
  const { heatmapData, survivalCurves, cohortLTVData, stats, isLoading } = useCohortAnalysis();
  const { refresh, isRefreshing, lastUpdated, customers } = useCustomerIntelligence();

  const hasData = customers.length > 0;

  return (
    <AppLayout>
      <div className="flex items-center justify-between mb-6">
        <PageHeader 
          title="Análise de Cohort" 
          description="Retenção evolutiva por mês de aquisição" 
        />
        <div className="flex items-center gap-3">
          {lastUpdated && (
            <span className="text-xs text-foreground/50">
              Atualizado: {format(new Date(lastUpdated), "dd/MM HH:mm", { locale: ptBR })}
            </span>
          )}
          <Button
            onClick={() => refresh()}
            disabled={isRefreshing}
            variant="outline"
            size="sm"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`} />
            Atualizar Base
          </Button>
        </div>
      </div>

      {!hasData && !isLoading ? (
        <div className="glass-card p-12 text-center">
          <h2 className="text-xl font-semibold text-foreground mb-2">Base de Clientes Vazia</h2>
          <p className="text-foreground/70 max-w-md mx-auto mb-4">
            Carregue sua base de clientes na aba Clientes para visualizar as análises de cohort.
          </p>
          <Button onClick={() => refresh()} disabled={isRefreshing}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`} />
            Carregar Clientes
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Stats Summary */}
          {stats && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="glass-card p-4">
                <p className="text-xs text-foreground/60 mb-1">Clientes Analisados</p>
                <p className="text-2xl font-bold tabular-nums">{stats.totalCustomers.toLocaleString("pt-BR")}</p>
              </div>
              <div className="glass-card p-4">
                <p className="text-xs text-foreground/60 mb-1">Retenção Média 30d</p>
                <p className="text-2xl font-bold tabular-nums">{stats.avgRetention30d.toFixed(1)}%</p>
              </div>
              <div className="glass-card p-4">
                <p className="text-xs text-foreground/60 mb-1">Melhor Cohort</p>
                <p className="text-2xl font-bold text-emerald-500 tabular-nums">{stats.bestCohort.rate.toFixed(1)}%</p>
              </div>
              <div className="glass-card p-4">
                <p className="text-xs text-foreground/60 mb-1">LTV Médio</p>
                <p className="text-2xl font-bold tabular-nums">
                  {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(stats.avgLTV)}
                </p>
              </div>
            </div>
          )}

          {/* Heatmap */}
          <CohortHeatmap data={heatmapData} isLoading={isLoading} />

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SurvivalCurve data={survivalCurves} isLoading={isLoading} />
            <CohortLTVChart data={cohortLTVData} isLoading={isLoading} />
          </div>
        </div>
      )}
    </AppLayout>
  );
}
