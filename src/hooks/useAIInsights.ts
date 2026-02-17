import { useQuery } from "@tanstack/react-query";
import { useMemo, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { MonthDriver, calculateMetricsFromDrivers } from "@/hooks/useMonthDrivers";

export interface AIInsight {
  message: string;
  severity: "low" | "medium" | "high";
}

export interface AIInsightsResponse {
  diagnosis: AIInsight;
  risk: AIInsight;
  priority: AIInsight;
}

interface ExecutedDataMonth {
  revenue?: number;
  revenue_captured?: number;
  orders_captured?: number;
  orders_paid?: number;
  spend?: number;
  sessions?: number;
  conv_rate?: number;
  approval_rate?: number;
  roas?: number;
}

interface UseAIInsightsInput {
  monthDrivers: MonthDriver[] | null;
  executedData: Record<number, ExecutedDataMonth>;
  year: number;
  segment?: string | null;
  historicalDrivers?: MonthDriver[] | null;
}

export interface UseAIInsightsResult {
  data: AIInsightsResponse | undefined;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  refetch: () => void;
  generate: () => void;
  hasGenerated: boolean;
  dataUpdatedAt: number | undefined;
}

// Generate a stable hash using rounded values
function generateStableDataHash(
  monthDrivers: MonthDriver[] | null,
  executedData: Record<number, ExecutedDataMonth>
): string {
  const driverSum = monthDrivers?.reduce((acc, d) => {
    return acc + (d.spend_media || 0) + (d.ticket || 0) + (d.conv_rate || 0);
  }, 0) || 0;

  const executedSum = Object.values(executedData).reduce((acc, e) => {
    return acc + (e.revenue || 0) + (e.spend || 0) + (e.orders_captured || 0);
  }, 0);

  return `${Math.round(driverSum)}-${Math.round(executedSum)}`;
}

// Build monthly breakdown for AI
function buildMonthlyBreakdown(monthDrivers: MonthDriver[] | null) {
  if (!monthDrivers || monthDrivers.length === 0) return [];
  return monthDrivers.map((d) => {
    const m = calculateMetricsFromDrivers(d);
    return {
      month: d.month,
      revenue_captured: Math.round(m.revenue_captured),
      revenue_billed: Math.round(m.revenue_billed),
      spend_total: Math.round(m.spend_total),
      sessions_total: Math.round(m.sessions_total),
      orders_captured: Math.round(m.orders_captured),
      ticket: Math.round(d.ticket || 0),
      conv_rate: +(d.conv_rate || 0).toFixed(2),
      retention_rate: +(d.retention_rate || 0).toFixed(1),
      approval_rate: +(d.approval_rate || 0).toFixed(1),
      cps_media: +(d.cps_media || 0).toFixed(2),
      roas: m.spend_total > 0 ? +(m.revenue_captured / m.spend_total).toFixed(2) : 0,
    };
  }).sort((a, b) => a.month - b.month);
}

// Aggregate data for the AI prompt
function aggregateDataForAI(
  monthDrivers: MonthDriver[] | null,
  executedData: Record<number, ExecutedDataMonth>,
  year: number,
  segment?: string | null,
  historicalDrivers?: MonthDriver[] | null
) {
  // Aggregate planned totals
  let totalPlannedRevenue = 0;
  let totalPlannedSpend = 0;
  let totalPlannedOrders = 0;
  let totalPlannedSessions = 0;
  let retentionSum = 0;
  let convSum = 0;
  let approvalSum = 0;
  let ticketSum = 0;
  let cpsSum = 0;
  let driverCount = 0;

  if (monthDrivers && monthDrivers.length > 0) {
    for (const driver of monthDrivers) {
      const metrics = calculateMetricsFromDrivers(driver);
      totalPlannedRevenue += metrics.revenue_captured || 0;
      totalPlannedSpend += metrics.spend_total || 0;
      totalPlannedOrders += metrics.orders_captured || 0;
      totalPlannedSessions += metrics.sessions_total || 0;
      retentionSum += driver.retention_rate || 0;
      convSum += driver.conv_rate || 0;
      approvalSum += driver.approval_rate || 0;
      ticketSum += driver.ticket || 0;
      cpsSum += driver.cps_media || 0;
      driverCount++;
    }
  }

  const plannedRoas = totalPlannedSpend > 0 ? totalPlannedRevenue / totalPlannedSpend : 0;

  // Aggregate executed data
  let totalExecutedRevenue = 0;
  let totalExecutedSpend = 0;
  let totalExecutedOrders = 0;
  let totalExecutedSessions = 0;
  let executedConvSum = 0;
  let executedApprovalSum = 0;
  let executedRoasSum = 0;
  let monthsWithData = 0;

  for (const [, data] of Object.entries(executedData)) {
    if (data.revenue || data.revenue_captured || data.spend) {
      totalExecutedRevenue += data.revenue_captured || data.revenue || 0;
      totalExecutedSpend += data.spend || 0;
      totalExecutedOrders += data.orders_captured || data.orders_paid || 0;
      totalExecutedSessions += data.sessions || 0;
      executedConvSum += data.conv_rate || 0;
      executedApprovalSum += data.approval_rate || 0;
      executedRoasSum += data.roas || 0;
      monthsWithData++;
    }
  }

  // Historical year totals
  let historicalTotals = null;
  const historicalMonthly = buildMonthlyBreakdown(historicalDrivers);
  if (historicalDrivers && historicalDrivers.length > 0) {
    let hRevenue = 0, hSpend = 0, hOrders = 0, hSessions = 0;
    let hRetSum = 0, hConvSum = 0, hTicketSum = 0, hCount = 0;
    for (const d of historicalDrivers) {
      const m = calculateMetricsFromDrivers(d);
      hRevenue += m.revenue_captured;
      hSpend += m.spend_total;
      hOrders += m.orders_captured;
      hSessions += m.sessions_total;
      hRetSum += d.retention_rate || 0;
      hConvSum += d.conv_rate || 0;
      hTicketSum += d.ticket || 0;
      hCount++;
    }
    historicalTotals = {
      year: year - 1,
      totalRevenue: hRevenue,
      totalSpend: hSpend,
      totalOrders: hOrders,
      totalSessions: hSessions,
      avgRetentionRate: hCount > 0 ? hRetSum / hCount : 0,
      avgConvRate: hCount > 0 ? hConvSum / hCount : 0,
      avgTicket: hCount > 0 ? hTicketSum / hCount : 0,
      roas: hSpend > 0 ? hRevenue / hSpend : 0,
    };
  }

  return {
    year,
    segment: segment || "fashion",
    planned: {
      totalRevenue: totalPlannedRevenue,
      totalSpend: totalPlannedSpend,
      totalOrders: totalPlannedOrders,
      totalSessions: totalPlannedSessions,
      avgRetentionRate: driverCount > 0 ? retentionSum / driverCount : 0,
      avgConvRate: driverCount > 0 ? convSum / driverCount : 0,
      avgApprovalRate: driverCount > 0 ? approvalSum / driverCount : 0,
      avgTicket: driverCount > 0 ? ticketSum / driverCount : 0,
      avgCpsMedia: driverCount > 0 ? cpsSum / driverCount : 0,
      plannedRoas,
    },
    plannedMonthly: buildMonthlyBreakdown(monthDrivers),
    historical: historicalTotals,
    historicalMonthly: historicalMonthly.length > 0 ? historicalMonthly : null,
    executed: {
      totalRevenue: totalExecutedRevenue,
      totalSpend: totalExecutedSpend,
      totalOrders: totalExecutedOrders,
      totalSessions: totalExecutedSessions,
      avgConvRate: monthsWithData > 0 ? executedConvSum / monthsWithData : 0,
      avgApprovalRate: monthsWithData > 0 ? executedApprovalSum / monthsWithData : 0,
      avgRoas: monthsWithData > 0 ? executedRoasSum / monthsWithData : 0,
      monthsWithData,
    },
  };
}

export function useAIInsights({ monthDrivers, executedData, year, segment, historicalDrivers }: UseAIInsightsInput): UseAIInsightsResult {
  const [hasRequested, setHasRequested] = useState(false);

  // Generate stable hash to detect data changes
  const dataHash = useMemo(
    () => generateStableDataHash(monthDrivers, executedData),
    [monthDrivers, executedData]
  );

  // Check if we have enough data to generate insights
  const hasData = useMemo(() => {
    const hasDrivers = monthDrivers && monthDrivers.length > 0;
    const hasExecuted = Object.keys(executedData).length > 0;
    return hasDrivers || hasExecuted;
  }, [monthDrivers, executedData]);

  const query = useQuery({
    queryKey: ["ai-insights", year, dataHash],
    queryFn: async (): Promise<AIInsightsResponse> => {
      const aggregated = aggregateDataForAI(monthDrivers, executedData, year, segment, historicalDrivers);

      const { data, error } = await supabase.functions.invoke("generate-planning-insights", {
        body: aggregated,
      });

      if (error) {
        console.error("AI insights error:", error);
        throw error;
      }

      return data as AIInsightsResponse;
    },
    staleTime: 30 * 60 * 1000, // 30 minutes cache
    gcTime: 60 * 60 * 1000, // Keep in cache for 1 hour
    refetchOnWindowFocus: false,
    retry: 1,
    // Only fetch when user explicitly requests
    enabled: hasData && hasRequested,
  });

  const generate = useCallback(() => {
    setHasRequested(true);
    if (query.data) {
      query.refetch();
    }
  }, [query]);

  return {
    data: query.data,
    isLoading: query.isLoading && hasRequested,
    isFetching: query.isFetching,
    isError: query.isError,
    refetch: query.refetch,
    generate,
    hasGenerated: hasRequested,
    dataUpdatedAt: query.dataUpdatedAt || undefined,
  };
}
