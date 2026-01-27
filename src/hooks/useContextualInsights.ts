import { useQuery } from "@tanstack/react-query";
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
  isError: boolean;
  refetch: () => void;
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
  enabled?: boolean;
}

// Simple hash function for cache key
function hashData(data: unknown): string {
  const str = JSON.stringify(data);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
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
  enabled = true,
}: UseContextualInsightsParams) {
  const { currentAccount } = useApp();
  
  // Fetch planning data for the month
  const { data: monthDrivers } = useMonthDrivers(year);
  
  // Find the current month's driver and calculate planned metrics
  const plannedData = (() => {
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
  })();
  
  // Create a hash of the data to use as cache key
  const dataHash = hashData({
    context,
    year,
    month,
    currentDay,
    mtdData,
    contextData,
    plannedData,
    segment,
  });
  
  const query = useQuery<ContextualInsights>({
    queryKey: ["contextual-insights", currentAccount?.id, context, year, month, dataHash],
    queryFn: async () => {
      // Ensure we have meaningful data
      const hasData = mtdData.revenue > 0 || mtdData.orders > 0 || mtdData.sessions > 0;
      if (!hasData) {
        return getEmptyInsights(context);
      }

      const { data, error } = await supabase.functions.invoke("generate-contextual-insights", {
        body: {
          context,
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
    enabled: enabled && !!currentAccount?.id,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
    retry: 1,
  });

  return {
    insights: query.data,
    plannedData,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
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
