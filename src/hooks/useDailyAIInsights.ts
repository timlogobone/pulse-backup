import { useQuery } from "@tanstack/react-query";
import { useMemo, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface DailyAIInsight {
  message: string;
  severity: "low" | "medium" | "high";
}

export interface DailyAIInsightsResponse {
  diagnosis: DailyAIInsight;
  risk: DailyAIInsight;
  priority: DailyAIInsight;
}

interface MtdTotals {
  revenue: number;
  spend: number;
  sessions: number;
  orders_approved: number;
  roas: number | null;
  cps: number | null;
  conv_rate: number | null;
  ticket: number | null;
  spend_facebook?: number;
  spend_google?: number;
  sessions_facebook?: number;
  sessions_google?: number;
  sessions_organic?: number;
}

interface PlannedData {
  revenue: number;
  spend: number;
  orders: number;
  sessions: number;
  roas: number;
}

interface WeeklyMetric {
  week: number;
  revenue: number;
  spend: number;
  roas: number | null;
}

interface UseDailyAIInsightsInput {
  year: number;
  month: number;
  currentDay: number;
  daysInMonth: number;
  mtdTotals: MtdTotals;
  plannedData: PlannedData | null;
  weeklyMetrics: WeeklyMetric[];
}

export interface UseDailyAIInsightsResult {
  data: DailyAIInsightsResponse | undefined;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  refetch: () => void;
  generate: () => void;
  hasGenerated: boolean;
  dataUpdatedAt: number | undefined;
}

// Generate a stable hash using only rounded primitive values
function generateStableDataHash(input: UseDailyAIInsightsInput): string {
  const { mtdTotals, weeklyMetrics, currentDay, year, month } = input;
  
  const revenue = Math.round(mtdTotals.revenue || 0);
  const spend = Math.round(mtdTotals.spend || 0);
  const sessions = Math.round(mtdTotals.sessions || 0);
  const weeklySum = Math.round(weeklyMetrics.reduce((acc, w) => acc + (w.revenue || 0), 0));
  
  return `${year}-${month}-${currentDay}-${revenue}-${spend}-${sessions}-${weeklySum}`;
}

export function useDailyAIInsights(input: UseDailyAIInsightsInput): UseDailyAIInsightsResult {
  const { year, month, currentDay, daysInMonth, mtdTotals, plannedData, weeklyMetrics } = input;
  const [hasRequested, setHasRequested] = useState(false);

  // Generate stable hash to detect data changes
  const dataHash = useMemo(() => generateStableDataHash(input), [
    input.year, 
    input.month, 
    input.currentDay,
    input.mtdTotals.revenue,
    input.mtdTotals.spend,
    input.mtdTotals.sessions,
  ]);

  // Check if we have enough data to generate insights
  const hasData = useMemo(() => {
    return mtdTotals.revenue > 0 || mtdTotals.spend > 0 || mtdTotals.sessions > 0;
  }, [mtdTotals.revenue, mtdTotals.spend, mtdTotals.sessions]);

  const query = useQuery({
    queryKey: ["daily-ai-insights", year, month, dataHash],
    queryFn: async (): Promise<DailyAIInsightsResponse> => {
      const payload = {
        year,
        month,
        currentDay,
        daysInMonth,
        mtd: {
          revenue: mtdTotals.revenue || 0,
          spend: mtdTotals.spend || 0,
          sessions: mtdTotals.sessions || 0,
          orders: mtdTotals.orders_approved || 0,
          roas: mtdTotals.roas,
          cps: mtdTotals.cps,
          convRate: mtdTotals.conv_rate,
          ticket: mtdTotals.ticket,
        },
        planned: plannedData ? {
          revenue: plannedData.revenue,
          spend: plannedData.spend,
          orders: plannedData.orders,
          sessions: plannedData.sessions,
          roas: plannedData.roas,
        } : null,
        weeklyMetrics: weeklyMetrics.map(w => ({
          week: w.week,
          revenue: w.revenue || 0,
          spend: w.spend || 0,
          roas: w.roas,
        })),
        channels: {
          spendMeta: mtdTotals.spend_facebook || 0,
          spendGoogle: mtdTotals.spend_google || 0,
          spendTiktok: 0,
          sessionsMeta: mtdTotals.sessions_facebook || 0,
          sessionsGoogle: mtdTotals.sessions_google || 0,
          sessionsOrganic: mtdTotals.sessions_organic || 0,
        },
      };

      const { data, error } = await supabase.functions.invoke("generate-daily-insights", {
        body: payload,
      });

      if (error) {
        console.error("Daily AI insights error:", error);
        throw error;
      }

      return data as DailyAIInsightsResponse;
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
    hasGenerated: hasRequested && !!query.data,
    dataUpdatedAt: query.dataUpdatedAt,
  };
}
