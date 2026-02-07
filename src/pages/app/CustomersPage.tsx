import React, { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { RefreshCw, Users } from "lucide-react";
import { useCustomerIntelligence } from "@/hooks/useCustomerIntelligence";
import {
  CustomerHealthKPIs,
  CustomerRetentionSection,
  CustomerCohortSection,
  CustomerClusterSection,
  CustomerRiskMap,
  CustomerTable,
  CustomerCognitiveAgent,
  PurchaseIntervalChart,
} from "@/components/customers";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function CustomersPage() {
  const {
    customers,
    cohorts,
    healthKPIs,
    retentionMetrics,
    clusterSummaries,
    isLoading,
    isRefreshing,
    refresh,
    lastUpdated,
  } = useCustomerIntelligence();

  const [selectedCluster, setSelectedCluster] = useState<string | null>(null);

  const handleClusterClick = (cluster: string) => {
    setSelectedCluster(prev => prev === cluster ? null : cluster);
  };

  const hasData = customers.length > 0;

  return (
    <AppLayout>
      <div className="flex items-center justify-between mb-6">
        <PageHeader
          title="Clientes"
          description="Painel de inteligência: retenção, LTV e risco de churn"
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
            variant={hasData ? "outline" : "default"}
            size="sm"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`} />
            {hasData ? "Atualizar Base" : "Carregar Clientes"}
          </Button>
        </div>
      </div>

      {!hasData && !isLoading ? (
        <div className="glass-card p-12 text-center">
          <div className="flex justify-center mb-4">
            <div className="p-4 rounded-full bg-primary/10">
              <Users className="h-12 w-12 text-primary" />
            </div>
          </div>
          <h2 className="text-xl font-semibold text-foreground mb-2">
            Carregue sua Base de Clientes
          </h2>
          <p className="text-foreground/70 max-w-md mx-auto mb-6">
            Clique em "Carregar Clientes" para processar seus pedidos e gerar 
            a análise RFV com segmentação automática.
          </p>
          <Button onClick={() => refresh()} disabled={isRefreshing}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`} />
            Carregar Clientes
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 1️⃣ VISÃO GERAL – SAÚDE DA BASE */}
          <section>
            <h2 className="text-sm font-medium text-foreground/60 uppercase tracking-wide mb-3">
              Saúde da Base
            </h2>
            <CustomerHealthKPIs kpis={healthKPIs} isLoading={isLoading} />
          </section>

          {/* 2️⃣ TEMPO ENTRE COMPRAS + RETENÇÃO */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <PurchaseIntervalChart customers={customers} isLoading={isLoading} />
            <CustomerRetentionSection metrics={retentionMetrics} isLoading={isLoading} />
          </section>

          {/* 3️⃣ COHORTS + 4️⃣ SEGMENTAÇÃO */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <CustomerCohortSection cohorts={cohorts} isLoading={isLoading} />
            <CustomerClusterSection
              clusters={clusterSummaries}
              totalRevenue={healthKPIs.revenueRecurring + healthKPIs.revenueNew}
              totalCustomers={healthKPIs.totalCustomers}
              onClusterClick={handleClusterClick}
              selectedCluster={selectedCluster}
              isLoading={isLoading}
            />
          </section>

          {/* 5️⃣ MAPA DE RISCO */}
          <section>
            <CustomerRiskMap customers={customers} isLoading={isLoading} />
          </section>

          {/* LISTAGEM DE CLIENTES (SECUNDÁRIA) */}
          <section>
            <CustomerTable
              customers={customers}
              selectedCluster={selectedCluster}
              onClearFilter={() => setSelectedCluster(null)}
              isLoading={isLoading}
            />
          </section>

          {/* AGENTE COGNITIVO */}
          <section>
            <CustomerCognitiveAgent
              customers={customers}
              cohorts={cohorts}
              clusters={clusterSummaries}
              healthKPIs={healthKPIs}
              isDataLoading={isLoading}
            />
          </section>
        </div>
      )}
    </AppLayout>
  );
}
