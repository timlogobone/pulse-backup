import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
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

// Generate a simple hash of the data to detect changes
function generateDataHash(input: UseDailyAIInsightsInput): string {
  const { mtdTotals, weeklyMetrics, currentDay } = input;
  
  const mtdSum = (mtdTotals.revenue || 0) + (mtdTotals.spend || 0) + (mtdTotals.sessions || 0);
  const weeklySum = weeklyMetrics.reduce((acc, w) => acc + (w.revenue || 0), 0);
  
  return `${currentDay}-${Math.round(mtdSum)}-${Math.round(weeklySum)}`;
}

export function useDailyAIInsights(input: UseDailyAIInsightsInput) {
  const { year, month, currentDay, daysInMonth, mtdTotals, plannedData, weeklyMetrics } = input;

  // Generate hash to detect data changes
  const dataHash = useMemo(() => generateDataHash(input), [input]);

  // Check if we have enough data to generate insights
  const hasData = useMemo(() => {
    return mtdTotals.revenue > 0 || mtdTotals.spend > 0 || mtdTotals.sessions > 0;
  }, [mtdTotals]);

  return useQuery({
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
    staleTime: 5 * 60 * 1000, // 5 minutes cache
    gcTime: 10 * 60 * 1000, // Keep in cache for 10 minutes
    refetchOnWindowFocus: false,
    retry: 1,
    enabled: hasData,
  });
}
