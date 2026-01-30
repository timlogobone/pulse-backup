import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import { useChurnPrediction } from "@/hooks/useChurnPrediction";
import { useCustomerIntelligence } from "@/hooks/useCustomerIntelligence";
import { ChurnPredictionCard, RetentionBenchmarkCard, CategoryRetentionCard } from "@/components/retention";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function RetentionPage() {
  const { churnRiskCustomers, retentionBenchmarks, categoryRetention, stats, isLoading } = useChurnPrediction();
  const { refresh, isRefreshing, lastUpdated, customers } = useCustomerIntelligence();

  const hasData = customers.length > 0;

  return (
    <AppLayout>
      <div className="flex items-center justify-between mb-6">
        <PageHeader 
          title="Retenção Avançada" 
          description="Predição de churn, benchmarks e análise por categoria" 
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
            Carregue sua base de clientes na aba Clientes para visualizar as análises de retenção.
          </p>
          <Button onClick={() => refresh()} disabled={isRefreshing}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`} />
            Carregar Clientes
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Churn Prediction */}
          <ChurnPredictionCard 
            customers={churnRiskCustomers} 
            stats={stats} 
            isLoading={isLoading} 
          />

          {/* Benchmark + Category */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <RetentionBenchmarkCard benchmarks={retentionBenchmarks} isLoading={isLoading} />
            <CategoryRetentionCard categories={categoryRetention} isLoading={isLoading} />
          </div>
        </div>
      )}
    </AppLayout>
  );
}
