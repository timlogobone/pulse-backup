import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { useApp } from "@/contexts/AppContext";
import { TrendingUp, DollarSign, ShoppingCart, Target } from "lucide-react";

export default function OverviewPage() {
  const { currentAccount } = useApp();

  return (
    <AppLayout>
      <PageHeader title="Visão Geral" description={currentAccount?.name || ""} />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
        <MetricCard title="Receita MTD" value="R$ 0,00" icon={<DollarSign className="h-5 w-5" />} />
        <MetricCard title="Investimento MTD" value="R$ 0,00" icon={<TrendingUp className="h-5 w-5" />} />
        <MetricCard title="Pedidos" value="0" icon={<ShoppingCart className="h-5 w-5" />} />
        <MetricCard title="ROAS" value="0.0x" icon={<Target className="h-5 w-5" />} />
      </div>

      <div className="glass-card p-8 text-center text-muted-foreground">
        Configure metas no Planejamento e insira dados no Diário para ver métricas.
      </div>
    </AppLayout>
  );
}
