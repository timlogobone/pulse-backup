import { useQuery } from "@tanstack/react-query";
import { useMemo, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { useMonthDrivers, calculateMetricsFromDrivers } from "./useMonthDrivers";

export type InsightContext = "sales" | "traffic" | "overview" | "monthly-trends";

export interface InsightSeverity {
  message: string;
  severity: "low" | "medium" | "high";
}

export interface PlannedMetrics {
  revenue: number;
  spend: number;
  orders: number;
  sessions: number;
  roas: number;
}

export interface ContextualInsights {
  diagnosis: InsightSeverity;
  risk: InsightSeverity;
  priority: InsightSeverity;
}

export interface ContextualInsightsResult {
  insights: ContextualInsights | undefined;
  plannedData: PlannedMetrics | null;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  refetch: () => void;
  generate: () => void;
  hasGenerated: boolean;
  dataUpdatedAt: number | undefined;
}

interface MtdData {
  revenue: number;
  spend: number;
  sessions: number;
  orders: number;
  roas: number | null;
  cps: number | null;
  convRate: number | null;
  ticket: number | null;
}

interface SalesContextData {
  topProducts?: Array<{ name: string; revenue: number; qty: number }>;
  topCategories?: Array<{ name: string; revenue: number; pct: number }>;
  avgProductPrice?: number;
  pendingOrders?: number;
}

interface TrafficContextData {
  funnelRates?: {
    viewToCart: number;
    cartToCheckout: number;
    checkoutToPurchase: number;
    overallConversion: number;
  };
  channelDistribution?: Array<{ channel: string; sessions: number; pct: number }>;
  bounceRate?: number;
}

interface MonthlyTrendsContextData {
  currentMonthVsAvg?: number;
  trend3m?: number;
  bestMonth?: { month: string; revenue: number };
  worstMonth?: { month: string; revenue: number };
  seasonality?: string;
}

type ContextData = SalesContextData | TrafficContextData | MonthlyTrendsContextData | Record<string, never>;

interface UseContextualInsightsParams {
  context: InsightContext;
  year: number;
  month: number;
  currentDay: number;
  daysInMonth: number;
  mtdData: MtdData;
  contextData?: ContextData;
  segment?: string;
  accountName?: string;
  enabled?: boolean;
}

// Stable hash using only primitive rounded values
function createStableHash(
  context: InsightContext,
  year: number,
  month: number,
  currentDay: number,
  mtdData: MtdData
): string {
  const revenue = Math.round(mtdData.revenue);
  const spend = Math.round(mtdData.spend);
  const sessions = Math.round(mtdData.sessions);
  const orders = Math.round(mtdData.orders);
  return `${context}-${year}-${month}-${currentDay}-${revenue}-${spend}-${sessions}-${orders}`;
}

export function useContextualInsights({
  context,
  year,
  month,
  currentDay,
  daysInMonth,
  mtdData,
  contextData,
  segment,
  accountName,
  enabled = true,
}: UseContextualInsightsParams): ContextualInsightsResult {
  const { currentAccount } = useApp();
  const [hasRequested, setHasRequested] = useState(false);
  
  // Fetch planning data for the month
  const { data: monthDrivers } = useMonthDrivers(year);
  
  // Find the current month's driver and calculate planned metrics
  const plannedData = useMemo(() => {
    const monthDriver = monthDrivers?.find(d => d.month === month);
    if (!monthDriver) return null;
    
    const calculated = calculateMetricsFromDrivers(monthDriver);
    return {
      revenue: calculated.revenue_captured,
      spend: calculated.spend_total,
      orders: calculated.orders_captured,
      sessions: calculated.sessions_total,
      roas: calculated.roas_captured,
    };
  }, [monthDrivers, month]);
  
  // Create a stable hash using primitive values
  const dataHash = useMemo(
    () => createStableHash(context, year, month, currentDay, mtdData),
    [context, year, month, currentDay, mtdData.revenue, mtdData.spend, mtdData.sessions, mtdData.orders]
  );
  
  const query = useQuery<ContextualInsights>({
    queryKey: ["contextual-insights", currentAccount?.id, context, dataHash],
    queryFn: async () => {
      // Ensure we have meaningful data
      const hasData = mtdData.revenue > 0 || mtdData.orders > 0 || mtdData.sessions > 0;
      if (!hasData) {
        return getEmptyInsights(context);
      }

      const { data, error } = await supabase.functions.invoke("generate-contextual-insights", {
        body: {
          context,
          accountName,
          year,
          month,
          currentDay,
          daysInMonth,
          mtd: {
            revenue: mtdData.revenue,
            spend: mtdData.spend,
            sessions: mtdData.sessions,
            orders: mtdData.orders,
            roas: mtdData.roas,
            cps: mtdData.cps,
            convRate: mtdData.convRate,
            ticket: mtdData.ticket,
          },
          planned: plannedData,
          contextData,
          segment: segment || "fashion",
        },
      });

      if (error) {
        console.error("Contextual insights error:", error);
        throw error;
      }

      return data as ContextualInsights;
    },
    // Only fetch when user explicitly requests
    enabled: enabled && !!currentAccount?.id && hasRequested,
    staleTime: 30 * 60 * 1000, // 30 minutes cache
    gcTime: 60 * 60 * 1000, // Keep in cache for 1 hour
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const generate = useCallback(() => {
    setHasRequested(true);
    if (query.data) {
      // If we already have data, refetch
      query.refetch();
    }
  }, [query]);

  return {
    insights: query.data,
    plannedData,
    isLoading: query.isLoading && hasRequested,
    isFetching: query.isFetching,
    isError: query.isError,
    refetch: query.refetch,
    generate,
    hasGenerated: hasRequested && !!query.data,
    dataUpdatedAt: query.dataUpdatedAt,
  };
}

function getEmptyInsights(context: InsightContext): ContextualInsights {
  const contextLabels: Record<InsightContext, string> = {
    sales: "vendas",
    traffic: "tráfego",
    overview: "performance",
    "monthly-trends": "tendências",
  };
  
  return {
    diagnosis: {
      message: `Sem dados suficientes para análise de ${contextLabels[context]}.`,
      severity: "low",
    },
    risk: {
      message: "Adicione dados para visualizar riscos.",
      severity: "low",
    },
    priority: {
      message: "Configure integrações para análises automáticas.",
      severity: "low",
    },
  };
}
