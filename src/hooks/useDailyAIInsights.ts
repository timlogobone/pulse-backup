import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface DailyAIInsight {
  message: string;
  severity: "low" | "medium" | "high";
}

export interface DailyAIDecision {
  title: string;
  option_a: string;
  option_b: string;
  recommendation: string;
  safety_rule?: string;
}

export interface DailyAIConfidence {
  level: "alta" | "media" | "baixa";
  reason: string;
}

export interface DailyAIInsightsResponse {
  diagnosis: DailyAIInsight;
  risks: DailyAIInsight;
  actions: DailyAIInsight;
  checklist: { items: string[] };
  decision: DailyAIDecision;
  confidence: DailyAIConfidence;
  // Backward compat
  risk?: DailyAIInsight;
  priority?: DailyAIInsight;
}

interface MtdTotals {
  revenue: number;
  spend: number;
  sessions: number;
  orders_approved: number;
  roas: number | null;
  cps: number | null;
  cps_media?: number | null;
  conv_rate: number | null;
  ticket: number | null;
  sessions_media?: number;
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
  sessions_media?: number;
  roas: number;
  conv_rate?: number;
  ticket?: number;
  cps?: number;
  cps_media?: number;
}

interface WeeklyMetric {
  week: number;
  revenue: number;
  spend: number;
  orders?: number;
  roas: number | null;
}

interface ProjectionData {
  base: number;
  pessimistic: number;
  optimistic: number;
  daysWithData: number;
}

interface DailyRow {
  date: string;
  revenue: number;
  spend: number;
  orders_approved?: number;
  sessions?: number;
  conv_rate?: number;
  roas?: number;
  ticket?: number;
  spend_facebook?: number;
  spend_google?: number;
  sessions_facebook?: number;
  sessions_google?: number;
}

interface ChannelAllocation {
  meta_pct: number;
  google_pct: number;
  tiktok_pct: number;
}

export interface UseDailyAIInsightsInput {
  year: number;
  month: number;
  currentDay: number;
  daysInMonth: number;
  mtdTotals: MtdTotals;
  plannedData: PlannedData | null;
  weeklyMetrics: WeeklyMetric[];
  projection?: ProjectionData | null;
  allDays?: DailyRow[];
  channelAllocation?: ChannelAllocation;
  accountName?: string;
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

function generateStableDataHash(input: UseDailyAIInsightsInput): string {
  const { mtdTotals, weeklyMetrics, currentDay, year, month } = input;
  const revenue = Math.round(mtdTotals.revenue || 0);
  const spend = Math.round(mtdTotals.spend || 0);
  const sessions = Math.round(mtdTotals.sessions || 0);
  const weeklySum = Math.round(weeklyMetrics.reduce((acc, w) => acc + (w.revenue || 0), 0));
  return `${year}-${month}-${currentDay}-${revenue}-${spend}-${sessions}-${weeklySum}`;
}

const MONTHS_PT = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

export function useDailyAIInsights(input: UseDailyAIInsightsInput): UseDailyAIInsightsResult {
  const {
    year, month, currentDay, daysInMonth,
    mtdTotals, plannedData, weeklyMetrics,
    projection, allDays, channelAllocation,
    accountName,
  } = input;

  const dataHash = useMemo(() => generateStableDataHash(input), [
    input.year, input.month, input.currentDay,
    input.mtdTotals.revenue, input.mtdTotals.spend, input.mtdTotals.sessions,
  ]);

  const hasData = useMemo(() => {
    return mtdTotals.revenue > 0 || mtdTotals.spend > 0 || mtdTotals.sessions > 0;
  }, [mtdTotals.revenue, mtdTotals.spend, mtdTotals.sessions]);

  const query = useQuery({
    queryKey: ["daily-ai-insights-v2", year, month, dataHash],
    queryFn: async (): Promise<DailyAIInsightsResponse> => {
      const today = new Date();
      const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

      const daysRemaining = daysInMonth - currentDay;
      const gapToGoal = plannedData ? plannedData.revenue - mtdTotals.revenue : null;
      const requiredDailyRevenue = gapToGoal !== null && daysRemaining > 0 ? gapToGoal / daysRemaining : null;
      const requiredDailyOrders = plannedData && daysRemaining > 0
        ? Math.max(0, plannedData.orders - mtdTotals.orders_approved) / daysRemaining
        : null;

      // Build context
      const context = {
        store: accountName || "Conta",
        period: { month: MONTHS_PT[month - 1], year },
        timezone: "America/Sao_Paulo",
        today: todayStr,
      };

      // Build scenario_current
      const scenario_current: Record<string, number | null> = {
        revenue_mtd: mtdTotals.revenue || 0,
        spend_mtd: mtdTotals.spend || 0,
        orders_mtd: mtdTotals.orders_approved || 0,
        sessions_mtd: mtdTotals.sessions || 0,
        roas_mtd: mtdTotals.roas,
        cps_mtd: mtdTotals.cps,
        aov_mtd: mtdTotals.ticket,
        conv_rate_mtd: mtdTotals.conv_rate,
      };

      // Build scenario_planned
      const scenario_planned = plannedData ? {
        revenue_goal: plannedData.revenue,
        spend_plan: plannedData.spend,
        orders_goal: plannedData.orders,
        roas_target: plannedData.roas,
        cps_target: plannedData.cps,
        aov_target: plannedData.ticket,
        conv_rate_target: plannedData.conv_rate,
      } : null;

      // Build projections
      const projections = projection ? {
        projected_revenue_base: projection.base,
        projected_revenue_pessimistic: projection.pessimistic,
        projected_revenue_optimistic: projection.optimistic,
        gap_to_goal: gapToGoal,
        days_elapsed: currentDay,
        days_remaining: daysRemaining,
        required_daily_revenue: requiredDailyRevenue,
        required_daily_orders: requiredDailyOrders,
      } : null;

      // Build weekly_comparison — normalize by days to avoid incomplete-week bias
      const currentWeekNum = Math.ceil(currentDay / 7);
      const weekly_comparison = weeklyMetrics
        .filter(w => w.revenue > 0 || w.spend > 0)
        .map(w => {
          const isCurrentWeek = w.week === currentWeekNum;
          // Calculate days in this week
          const weekStart = (w.week - 1) * 7 + 1;
          const weekEnd = Math.min(w.week * 7, daysInMonth);
          const totalDaysInWeek = weekEnd - weekStart + 1;
          const daysElapsed = isCurrentWeek
            ? currentDay - weekStart + 1
            : totalDaysInWeek;

          return {
            week: `W${w.week}`,
            is_current: isCurrentWeek,
            days_elapsed: daysElapsed,
            days_total: totalDaysInWeek,
            revenue_total: w.revenue,
            spend_total: w.spend,
            orders_total: w.orders || 0,
            roas: w.roas,
            // Daily averages for fair comparison
            revenue_daily_avg: daysElapsed > 0 ? Math.round(w.revenue / daysElapsed) : 0,
            spend_daily_avg: daysElapsed > 0 ? Math.round(w.spend / daysElapsed) : 0,
            orders_daily_avg: daysElapsed > 0 ? Math.round((w.orders || 0) / daysElapsed) : 0,
          };
        });

      // Build daily_table (last 14 days max to keep payload reasonable)
      const recentDays = (allDays || []).slice(-14);
      const daily_table = recentDays.map((d, idx) => {
        const dayNum = parseInt(d.date.split("-")[2], 10);
        return {
          day: dayNum,
          date: d.date,
          general: {
            spend: d.spend || 0,
            revenue: d.revenue || 0,
            orders: d.orders_approved || 0,
            conv_rate: d.conv_rate || null,
            roas: d.roas || null,
            aov: d.ticket || null,
          },
          sessions: {
            sessions: d.sessions || 0,
          },
          channels: {
            meta: { spend: d.spend_facebook || 0, sessions: d.sessions_facebook || 0 },
            google: { spend: d.spend_google || 0, sessions: d.sessions_google || 0 },
          },
        };
      });

      // Build budget_plan
      const totalSpend = mtdTotals.spend || 0;
      const budget_plan = channelAllocation ? {
        allocation_pct: {
          meta: channelAllocation.meta_pct || 0,
          google: channelAllocation.google_pct || 0,
          tiktok: channelAllocation.tiktok_pct || 0,
        },
        remaining_budget_total: plannedData ? Math.max(0, plannedData.spend - totalSpend) : null,
      } : null;

      // Build channel_breakdown
      const channel_breakdown = [
        {
          channel: "Meta Ads",
          spend: mtdTotals.spend_facebook || 0,
          share_spend: totalSpend > 0 ? ((mtdTotals.spend_facebook || 0) / totalSpend) * 100 : 0,
          sessions: mtdTotals.sessions_facebook || 0,
        },
        {
          channel: "Google Ads",
          spend: mtdTotals.spend_google || 0,
          share_spend: totalSpend > 0 ? ((mtdTotals.spend_google || 0) / totalSpend) * 100 : 0,
          sessions: mtdTotals.sessions_google || 0,
        },
        {
          channel: "Orgânico",
          spend: 0,
          share_spend: 0,
          sessions: mtdTotals.sessions_organic || 0,
        },
      ];

      const payload: Record<string, unknown> = {
        context,
        scenario_current,
      };
      if (scenario_planned) payload.scenario_planned = scenario_planned;
      if (projections) payload.projections = projections;
      if (weekly_comparison.length > 0) payload.weekly_comparison = weekly_comparison;
      if (daily_table.length > 0) payload.daily_table = daily_table;
      if (budget_plan) payload.budget_plan = budget_plan;
      payload.channel_breakdown = channel_breakdown;

      const { data, error } = await supabase.functions.invoke("generate-daily-insights", {
        body: payload,
      });

      if (error) {
        console.error("Daily AI insights error:", error);
        throw error;
      }

      return data as DailyAIInsightsResponse;
    },
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1,
    enabled: hasData,
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    refetch: query.refetch,
    generate: query.refetch,
    hasGenerated: !!query.data,
    dataUpdatedAt: query.dataUpdatedAt,
  };
}
