import React, { useState } from "react";
import { Link } from "react-router-dom";
import { OrgLayout } from "@/components/layouts/OrgLayout";
import { useOrg } from "@/contexts/OrgContext";
import { useAccount } from "@/contexts/AccountContext";
import { useOrgStats } from "@/hooks/useOrgStats";
import { useOrgAccountsRanking } from "@/hooks/useOrgAccountsRanking";
import { OrgKPICards } from "@/components/org/OrgKPICards";
import { OrgHealthCard } from "@/components/org/OrgHealthCard";
import { OrgDataQualityCard } from "@/components/org/OrgDataQualityCard";
import { OrgRankingTable } from "@/components/org/OrgRankingTable";
import { OrgAdminShortcuts } from "@/components/org/OrgAdminShortcuts";
import { OrgParetoCard } from "@/components/org/OrgParetoCard";
import { OrgDistributionCard } from "@/components/org/OrgDistributionCard";
import { OrgProjectionCard } from "@/components/org/OrgProjectionCard";
import { OrgCognitiveCard } from "@/components/org/OrgCognitiveCard";
import { OrgChannelShareCard } from "@/components/org/OrgChannelShareCard";
import { OrgWeeklyHeatmapCard } from "@/components/org/OrgWeeklyHeatmapCard";
import { OrgGrowthRateCard } from "@/components/org/OrgGrowthRateCard";
import { OrgEfficiencyCard } from "@/components/org/OrgEfficiencyCard";
import { OrgMoversCard } from "@/components/org/OrgMoversCard";
import { OrgAccountForecastCard } from "@/components/org/OrgAccountForecastCard";
import { OrgPeriodFilter, type OrgPeriod } from "@/components/org/OrgPeriodFilter";
import { useOrgStrategicMetrics } from "@/hooks/useOrgStrategicMetrics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus } from "lucide-react";
import { formatCurrency } from "@/lib/constants";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
} from "recharts";

export default function OrgDashboardPage() {
  const { currentOrg, isAgency } = useOrg();
  const { accounts } = useAccount();
  const { data: stats, isLoading: statsLoading } = useOrgStats();
  const [period, setPeriod] = useState<OrgPeriod>("30d");
  const [customRange, setCustomRange] = useState<{ from?: Date; to?: Date }>({});
  const { data: rankingData, isLoading: rankingLoading } = useOrgAccountsRanking(period, period === "custom" ? customRange : undefined);
  const { data: strategicData, isLoading: strategicLoading } = useOrgStrategicMetrics(period, period === "custom" ? customRange : undefined);

  const isLoading = statsLoading || rankingLoading;
  const consolidated = rankingData?.consolidated ?? {
    totalRevenue: 0, totalSpend: 0, totalOrders: 0, avgTicket: 0, avgRoas: 0,
    prevTotalRevenue: 0, prevTotalSpend: 0, prevTotalOrders: 0, prevAvgTicket: 0, prevAvgRoas: 0,
  };

  const accountLabel = isAgency ? "Clientes" : "Minhas Lojas";
  const newAccountLabel = isAgency ? "Novo Cliente" : "Nova Loja";
  const periodLabelsMap: Record<string, string> = {
    today: "Hoje", yesterday: "Ontem", "7d": "7 dias", "30d": "30 dias",
    mtd: "MTD", last_month: "Mês passado", "3m": "3 meses", ytd: "YTD",
  };
  const periodLabel = period === "custom" && customRange.from && customRange.to
    ? `${customRange.from.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} — ${customRange.to.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}`
    : periodLabelsMap[period] || "30 dias";

  return (
    <OrgLayout>
      <div className="space-y-6">
        {/* Header + Admin Shortcuts + Period Filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold">Dashboard</h1>
            <p className="text-muted-foreground">
              Visão geral {isAgency ? "da agência" : "da"} {currentOrg?.name}
            </p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <OrgPeriodFilter value={period} onChange={setPeriod} customRange={customRange} onCustomRangeChange={setCustomRange} />
            <OrgAdminShortcuts />
            <Button asChild>
              <Link to="/org/accounts">
                <Plus className="mr-2 h-4 w-4" />
                {newAccountLabel}
              </Link>
            </Button>
          </div>
        </div>

        {/* KPI Cards with Variations */}
        <OrgKPICards
          consolidated={consolidated}
          totalAccounts={stats?.totalAccounts || 0}
          totalMembers={stats?.totalMembers || 0}
          isAgency={isAgency}
          isLoading={isLoading}
          periodLabel={periodLabel}
        />

        {/* Movers & Shakers */}
        {!rankingLoading && rankingData && rankingData.accounts.length >= 2 && (
          <OrgMoversCard accounts={rankingData.accounts} isAgency={isAgency} />
        )}

        {/* Health + Data Quality side by side */}
        {!rankingLoading && rankingData && rankingData.accounts.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            <OrgHealthCard accounts={rankingData.accounts} isAgency={isAgency} />
            <OrgDataQualityCard accounts={rankingData.accounts} isAgency={isAgency} />
          </div>
        )}

        {/* Trend Chart */}
        {rankingData?.trend && rankingData.trend.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Receita Consolidada — {periodLabel}</CardTitle>
            </CardHeader>
            <CardContent>
              {rankingLoading ? (
                <Skeleton className="h-[220px] w-full" />
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={rankingData.trend}>
                    <defs>
                      <linearGradient id="orgRevGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      interval="preserveStartEnd"
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      tickFormatter={(v) => formatCurrency(v)}
                      width={50}
                      tickLine={false}
                      axisLine={false}
                    />
                    <RechartsTooltip
                      contentStyle={{
                        background: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "var(--radius)",
                        fontSize: 12,
                      }}
                      formatter={(value: number) => [formatCurrency(value), "Receita"]}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                      fill="url(#orgRevGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        )}

        {/* Account Forecast */}
        {!rankingLoading && rankingData && rankingData.accounts.length > 0 && (
          <OrgAccountForecastCard accounts={rankingData.accounts} isAgency={isAgency} />
        )}

        {/* Analytics: Pareto + Distribution + Projection */}
        {!rankingLoading && rankingData && rankingData.accounts.length >= 2 && (
          <div className="grid gap-4 md:grid-cols-3">
            <OrgParetoCard accounts={rankingData.accounts} isAgency={isAgency} />
            <OrgDistributionCard accounts={rankingData.accounts} />
            <OrgProjectionCard />
          </div>
        )}

        {/* Strategic Metrics */}
        {!strategicLoading && strategicData && (
          <>
            {(strategicData.channelShares.length > 0 || strategicData.growthRates.length > 0) && (
              <div className="grid gap-4 md:grid-cols-2">
                <OrgChannelShareCard channelShares={strategicData.channelShares} totals={strategicData.totals} />
                <OrgGrowthRateCard growthRates={strategicData.growthRates} isAgency={isAgency} />
              </div>
            )}

            {strategicData.weeklyHeatmap.length > 0 && (
              <OrgWeeklyHeatmapCard heatmap={strategicData.weeklyHeatmap} />
            )}

            {strategicData.efficiency.length > 0 && (
              <OrgEfficiencyCard efficiency={strategicData.efficiency} isAgency={isAgency} />
            )}
          </>
        )}

        {/* Accounts Ranking or Welcome */}
        {accounts.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Bem-vindo ao PULSE</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-4">
                {isAgency
                  ? `Acesse o menu "${accountLabel}" para adicionar seus clientes e começar a acompanhar as métricas.`
                  : `Acesse o menu "${accountLabel}" para configurar suas lojas e começar a acompanhar suas métricas.`}
              </p>
              <Button asChild>
                <Link to="/org/accounts">
                  <Plus className="mr-2 h-4 w-4" />
                  {isAgency ? "Adicionar primeiro cliente" : "Criar primeira loja"}
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <OrgRankingTable
            accounts={rankingData?.accounts || []}
            isAgency={isAgency}
            isLoading={rankingLoading}
            periodLabel={periodLabel}
          />
        )}

        {/* Cognitive AI Card — below ranking */}
        {!rankingLoading && rankingData && rankingData.accounts.length > 0 && (
          <OrgCognitiveCard
            accounts={rankingData.accounts}
            consolidated={consolidated}
            orgName={currentOrg?.name || ""}
            isAgency={isAgency}
          />
        )}
      </div>
    </OrgLayout>
  );
}
