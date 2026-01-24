import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { RevenueSpendChart } from "@/components/charts/RevenueSpendChart";
import { RoasChart } from "@/components/charts/RoasChart";
import { WeeklyComparisonChart } from "@/components/charts/WeeklyComparisonChart";
import { useApp } from "@/contexts/AppContext";
import { useLast30DaysChart, useWeeklyComparisonChart } from "@/hooks/useChartData";
import { useMonthPacing } from "@/hooks/useMonthPacing";
import { TrendingUp, DollarSign, ShoppingCart, Target } from "lucide-react";

export default function OverviewPage() {
  const { currentAccount } = useApp();
  const today = new Date();
  
  const { data: chartData, isLoading: chartLoading } = useLast30DaysChart();
  const { data: weeklyData, isLoading: weeklyLoading } = useWeeklyComparisonChart(today.getFullYear(), today.getMonth() + 1);
  const { data: pacingData } = useMonthPacing(today.getFullYear(), today.getMonth() + 1);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  return (
    <AppLayout>
      <PageHeader title="Visão Geral" description={currentAccount?.name || ""} />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
        <MetricCard 
          title="Receita MTD" 
          value={formatCurrency(pacingData?.mtd.revenue || 0)} 
          icon={<DollarSign className="h-5 w-5" />} 
        />
        <MetricCard 
          title="Investimento MTD" 
          value={formatCurrency(pacingData?.mtd.spend || 0)} 
          icon={<TrendingUp className="h-5 w-5" />} 
        />
        <MetricCard 
          title="Pedidos" 
          value={(pacingData?.mtd.orders || 0).toString()} 
          icon={<ShoppingCart className="h-5 w-5" />} 
        />
        <MetricCard 
          title="ROAS" 
          value={pacingData?.mtd.roas ? `${pacingData.mtd.roas.toFixed(2)}x` : "0.0x"} 
          icon={<Target className="h-5 w-5" />} 
        />
      </div>

      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <RevenueSpendChart data={chartData || []} isLoading={chartLoading} title="Últimos 30 dias" />
          <RoasChart data={chartData || []} isLoading={chartLoading} targetRoas={pacingData?.target.roasPlan} />
        </div>
        <WeeklyComparisonChart data={weeklyData || []} isLoading={weeklyLoading} title="Mês Atual: Real vs Projetado" />
      </div>
    </AppLayout>
  );
}
