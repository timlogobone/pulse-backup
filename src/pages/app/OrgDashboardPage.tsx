import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { useApp } from "@/contexts/AppContext";
import { BarChart3, TrendingUp, Users, Store } from "lucide-react";

export default function OrgDashboardPage() {
  const { currentOrg, accounts } = useApp();

  return (
    <AppLayout>
      <PageHeader
        title={currentOrg?.name || "Dashboard"}
        description="Visão geral da organização"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
        <MetricCard title="Contas E-commerce" value={accounts.length} icon={<Store className="h-5 w-5" />} />
        <MetricCard title="Receita Total MTD" value="R$ 0,00" icon={<TrendingUp className="h-5 w-5" />} />
        <MetricCard title="Investimento MTD" value="R$ 0,00" icon={<BarChart3 className="h-5 w-5" />} />
        <MetricCard title="ROAS Médio" value="0.0x" icon={<TrendingUp className="h-5 w-5" />} />
      </div>

      <div className="glass-card p-8 text-center">
        <p className="text-muted-foreground">
          Selecione uma conta e-commerce no menu lateral para ver dados detalhados.
        </p>
      </div>
    </AppLayout>
  );
}
