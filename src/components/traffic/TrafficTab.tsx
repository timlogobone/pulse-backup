import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTrafficAnalysis } from "@/hooks/useTrafficAnalysis";
import { TrafficMetricsGrid } from "./TrafficMetricsGrid";
import { TrafficSessionsChart } from "./TrafficSessionsChart";
import { TrafficFunnelChart } from "./TrafficFunnelChart";
import { TrafficFunnelHistoryTable } from "./TrafficFunnelHistoryTable";
import { TrafficProductConversionTable } from "./TrafficProductConversionTable";
import { TrafficStateConversionTable } from "./TrafficStateConversionTable";
import { TrafficChannelPieChart } from "./TrafficChannelPieChart";
import { TrafficExecutiveSummary } from "./TrafficExecutiveSummary";
import { TrafficCPSCards } from "./TrafficCPSCards";
import { TrafficDataQualityCard } from "./TrafficDataQualityCard";
import { ContextualInsightsCard } from "@/components/overview/ContextualInsightsCard";
import { TrafficCPSChart } from "./TrafficCPSChart";
import { SalesSectionHeader } from "@/components/sales/SalesSectionHeader";
import { getDaysInMonth } from "date-fns";
import { useApp } from "@/contexts/AppContext";
import { supabase } from "@/integrations/supabase/client";

interface TrafficTabProps {
  startDate: Date;
  endDate: Date;
  compStartDate: Date | null;
  compEndDate: Date | null;
  comparisonLabel: string | null;
}

export function TrafficTab({
  startDate, endDate, compStartDate, compEndDate, comparisonLabel,
}: TrafficTabProps) {
  const { currentAccount } = useApp();
  const { data, isLoading } = useTrafficAnalysis(startDate, endDate, compStartDate, compEndDate);

  // Fetch last GA4 sync timestamp
  const { data: ga4Integration } = useQuery({
    queryKey: ["ga4-last-sync", currentAccount?.id],
    queryFn: async () => {
      if (!currentAccount?.id) return null;
      const { data } = await supabase
        .from("account_integrations")
        .select("last_sync_at")
        .eq("account_id", currentAccount.id)
        .eq("provider", "ga4")
        .maybeSingle();
      return data;
    },
    enabled: !!currentAccount?.id,
    staleTime: 5 * 60 * 1000,
  });

  const currentDay = endDate.getDate();
  const daysInMonth = getDaysInMonth(endDate);

  const trafficContextData = useMemo(() => {
    if (!data) return undefined;
    const funnel = data.funnel;
    const totalSessions = data.metrics.sessions.value || 0;
    const sa = data.spendAgg || { spend: 0, compSpend: 0, spendMeta: 0, compSpendMeta: 0, spendGoogle: 0, compSpendGoogle: 0, spendTiktok: 0, compSpendTiktok: 0 };

    const funnelRates = {
      viewToCart: funnel.sessions > 0 ? (funnel.addToCart / funnel.sessions) * 100 : 0,
      cartToCheckout: funnel.addToCart > 0 ? (funnel.checkout / funnel.addToCart) * 100 : 0,
      checkoutToPurchase: funnel.checkout > 0 ? (funnel.purchase / funnel.checkout) * 100 : 0,
      overallConversion: totalSessions > 0 ? (funnel.purchase / totalSessions) * 100 : 0,
    };

    const channelDistribution = (data.channelDistribution || []).map(c => ({
      channel: c.name,
      sessions: c.value,
      pct: totalSessions > 0 ? (c.value / totalSessions) * 100 : 0,
    }));

    // CPS data for AI
    const cpsGeral = totalSessions > 0 ? sa.spend / totalSessions : 0;
    const cpsMeta = data.metrics.sessionsFacebook.value > 0 ? sa.spendMeta / data.metrics.sessionsFacebook.value : 0;
    const cpsGoogle = data.metrics.sessionsGoogle.value > 0 ? sa.spendGoogle / data.metrics.sessionsGoogle.value : 0;

    return {
      funnelRates,
      channelDistribution,
      bounceRate: data.metrics.bounceRate.value || 0,
      cpsGeral,
      cpsMeta,
      cpsGoogle,
      organicVsPaidRatio: data.metrics.sessionsPaidMedia.value > 0
        ? data.metrics.sessionsOrganic.value / data.metrics.sessionsPaidMedia.value
        : 0,
    };
  }, [data]);

  return (
    <div className="space-y-6">
      {/* Contextual AI Insights Card */}
      <ContextualInsightsCard
        context="traffic"
        year={endDate.getFullYear()}
        month={endDate.getMonth() + 1}
        currentDay={currentDay}
        daysInMonth={daysInMonth}
        mtdData={{
          revenue: 0,
          spend: data?.spendAgg?.spend || 0,
          sessions: data?.metrics?.sessions?.value || 0,
          orders: data?.funnel?.purchase || 0,
          roas: null,
          cps: null,
          convRate: data?.metrics.conversionRate.value || null,
          ticket: null,
        }}
        contextData={trafficContextData}
        segment={(currentAccount as any)?.segment}
        accountName={(currentAccount as any)?.name}
      />

      {/* Data Quality Card */}
      <TrafficDataQualityCard
        data={data || null}
        isLoading={isLoading}
        lastSyncAt={ga4Integration?.last_sync_at}
      />

      {/* Executive Summary */}
      <TrafficExecutiveSummary data={data || null} isLoading={isLoading} />

      {/* Metrics Grid */}
      <TrafficMetricsGrid
        metrics={data?.metrics || null}
        isLoading={isLoading}
        comparisonLabel={comparisonLabel}
      />

      {/* CPS Cards */}
      <SalesSectionHeader title="Custo por Sessão" description="Eficiência de investimento por canal de mídia" />
      <TrafficCPSCards
        metrics={data?.metrics || null}
        spend={data?.spendAgg?.spend || 0}
        compSpend={data?.spendAgg?.compSpend || 0}
        spendMeta={data?.spendAgg?.spendMeta || 0}
        compSpendMeta={data?.spendAgg?.compSpendMeta || 0}
        spendGoogle={data?.spendAgg?.spendGoogle || 0}
        compSpendGoogle={data?.spendAgg?.compSpendGoogle || 0}
        spendTiktok={data?.spendAgg?.spendTiktok || 0}
        compSpendTiktok={data?.spendAgg?.compSpendTiktok || 0}
        isLoading={isLoading}
        comparisonLabel={comparisonLabel}
      />

      {/* CPS Daily Chart */}
      <TrafficCPSChart
        data={data?.cpsByDayChart || []}
        isLoading={isLoading}
      />

      {/* Charts row - Stacked Sessions and Pie Chart side by side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TrafficSessionsChart
          data={data?.sessionsByChannelChart || []}
          isLoading={isLoading}
        />
        <TrafficChannelPieChart
          data={data?.channelDistribution || []}
          isLoading={isLoading}
        />
      </div>

      {/* Funnel Chart with Benchmarks */}
      <TrafficFunnelChart
        data={data?.funnel || null}
        isLoading={isLoading}
      />

      {/* Two column layout for tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TrafficProductConversionTable
          data={data?.productConversion || []}
          isLoading={isLoading}
        />
        <TrafficStateConversionTable
          data={data?.stateConversion || []}
          isLoading={isLoading}
        />
      </div>

      {/* Monthly Funnel History Table */}
      <TrafficFunnelHistoryTable
        data={data?.monthlyFunnel || []}
        isLoading={isLoading}
      />
    </div>
  );
}
