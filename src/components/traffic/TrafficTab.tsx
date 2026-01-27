import React, { useMemo } from "react";
import { useTrafficAnalysis } from "@/hooks/useTrafficAnalysis";
import { TrafficMetricsGrid } from "./TrafficMetricsGrid";
import { TrafficSessionsChart } from "./TrafficSessionsChart";
import { TrafficFunnelChart } from "./TrafficFunnelChart";
import { TrafficFunnelHistoryTable } from "./TrafficFunnelHistoryTable";
import { TrafficProductConversionTable } from "./TrafficProductConversionTable";
import { TrafficStateConversionTable } from "./TrafficStateConversionTable";
import { TrafficChannelPieChart } from "./TrafficChannelPieChart";
import { ContextualInsightsCard } from "@/components/overview/ContextualInsightsCard";
import { getDaysInMonth } from "date-fns";
import { useApp } from "@/contexts/AppContext";

interface TrafficTabProps {
  startDate: Date;
  endDate: Date;
  compStartDate: Date;
  compEndDate: Date;
  comparisonLabel: string;
}

export function TrafficTab({
  startDate,
  endDate,
  compStartDate,
  compEndDate,
  comparisonLabel,
}: TrafficTabProps) {
  const { currentAccount } = useApp();
  const { data, isLoading } = useTrafficAnalysis(startDate, endDate, compStartDate, compEndDate);

  // AI Insights data
  const currentDay = endDate.getDate();
  const daysInMonth = getDaysInMonth(endDate);

  // Build contextual data for traffic
  const trafficContextData = useMemo(() => {
    if (!data) return undefined;
    
    const funnel = data.funnel;
    const totalSessions = data.metrics.sessions.value || 0;
    
    // Funnel rates
    const funnelRates = {
      viewToCart: funnel.sessions > 0 ? (funnel.addToCart / funnel.sessions) * 100 : 0,
      cartToCheckout: funnel.addToCart > 0 ? (funnel.checkout / funnel.addToCart) * 100 : 0,
      checkoutToPurchase: funnel.checkout > 0 ? (funnel.purchase / funnel.checkout) * 100 : 0,
      overallConversion: totalSessions > 0 ? (funnel.purchase / totalSessions) * 100 : 0,
    };
    
    // Channel distribution
    const channelDistribution = (data.channelDistribution || []).map(c => ({
      channel: c.name,
      sessions: c.value,
      pct: totalSessions > 0 ? (c.value / totalSessions) * 100 : 0,
    }));
    
    return {
      funnelRates,
      channelDistribution,
      bounceRate: data.metrics.bounceRate.value || 0,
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
          spend: 0,
          sessions: data?.metrics.sessions.value || 0,
          orders: data?.funnel.purchase || 0,
          roas: null,
          cps: null,
          convRate: data?.metrics.conversionRate.value || null,
          ticket: null,
        }}
        contextData={trafficContextData}
        segment={(currentAccount as any)?.segment}
      />

      {/* Metrics Grid - 3 rows x 6 columns */}
      <TrafficMetricsGrid
        metrics={data?.metrics || null}
        isLoading={isLoading}
        comparisonLabel={comparisonLabel}
      />

      {/* Charts row - Sessions and Pie Chart side by side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sessions Chart */}
        <TrafficSessionsChart
          data={data?.sessionsChart || []}
          isLoading={isLoading}
        />

        {/* Channel Distribution Pie Chart */}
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
        {/* Product Conversion Table */}
        <TrafficProductConversionTable
          data={data?.productConversion || []}
          isLoading={isLoading}
        />

        {/* State Conversion Table */}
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
