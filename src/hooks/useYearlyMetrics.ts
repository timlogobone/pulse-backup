import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { useMemo } from "react";

export interface MonthlyMetric {
  month: number;
  monthLabel: string;
  revenue: number;
  revenueTarget: number;
  revenuePct: number;
  spend: number;
  spendTarget: number;
  spendPct: number;
  orders: number;
  sessions: number;
  roas: number;
  convRate: number;
  ticket: number;
  status: "ahead" | "on-track" | "behind" | "pending";
}

export interface YearlyTotals {
  revenue: number;
  revenueTarget: number;
  spend: number;
  spendTarget: number;
  orders: number;
  sessions: number;
  avgRoas: number;
  avgConvRate: number;
  avgTicket: number;
  completedMonths: number;
}

const MONTH_LABELS = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez"
];

export function useYearlyMetrics(year: number) {
  const { currentAccount } = useApp();

  // Fetch monthly KPI summary
  const { data: monthlyData, isLoading: kpiLoading } = useQuery({
    queryKey: ["yearly-kpi", currentAccount?.id, year],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const startDate = `${year}-01-01`;
      const endDate = `${year}-12-31`;

      const { data, error } = await supabase
        .from("kpi_daily")
        .select("date, revenue, spend, orders_captured, sessions, ticket")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate)
        .lte("date", endDate)
        .order("date", { ascending: true });

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
    staleTime: 10 * 60 * 1000,
  });

  // Fetch monthly targets
  const { data: targetsData, isLoading: targetsLoading } = useQuery({
    queryKey: ["yearly-targets", currentAccount?.id, year],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("plan_month_targets")
        .select("month, target_revenue, target_spend, target_orders, target_sessions")
        .eq("account_id", currentAccount.id)
        .eq("year", year)
        .order("month", { ascending: true });

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
    staleTime: 10 * 60 * 1000,
  });

  const monthlyMetrics = useMemo<MonthlyMetric[]>(() => {
    if (!monthlyData) return [];

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    // Aggregate by month
    const monthAgg = new Map<number, {
      revenue: number;
      spend: number;
      orders: number;
      sessions: number;
      days: number;
    }>();

    for (const row of monthlyData) {
      const date = new Date(row.date);
      const month = date.getMonth() + 1;
      
      const current = monthAgg.get(month) || { 
        revenue: 0, spend: 0, orders: 0, sessions: 0, days: 0 
      };
      
      current.revenue += row.revenue || 0;
      current.spend += row.spend || 0;
      current.orders += row.orders_captured || 0;
      current.sessions += row.sessions || 0;
      current.days += 1;
      
      monthAgg.set(month, current);
    }

    // Build monthly metrics
    const result: MonthlyMetric[] = [];
    
    for (let month = 1; month <= 12; month++) {
      const agg = monthAgg.get(month);
      const target = targetsData?.find(t => t.month === month);
      
      const revenue = agg?.revenue || 0;
      const spend = agg?.spend || 0;
      const orders = agg?.orders || 0;
      const sessions = agg?.sessions || 0;
      
      const revenueTarget = target?.target_revenue || 0;
      const spendTarget = target?.target_spend || 0;
      
      const revenuePct = revenueTarget > 0 ? (revenue / revenueTarget) * 100 : 0;
      const spendPct = spendTarget > 0 ? (spend / spendTarget) * 100 : 0;
      
      const roas = spend > 0 ? revenue / spend : 0;
      const convRate = sessions > 0 ? (orders / sessions) * 100 : 0;
      const ticket = orders > 0 ? revenue / orders : 0;
      
      // Determine status
      let status: MonthlyMetric["status"] = "pending";
      if (year < currentYear || (year === currentYear && month < currentMonth)) {
        // Past month
        if (revenuePct >= 100) status = "ahead";
        else if (revenuePct >= 90) status = "on-track";
        else status = "behind";
      } else if (year === currentYear && month === currentMonth) {
        // Current month - check pacing
        const dayOfMonth = now.getDate();
        const daysInMonth = new Date(year, month, 0).getDate();
        const expectedPct = (dayOfMonth / daysInMonth) * 100;
        
        if (revenuePct >= expectedPct * 0.95) status = "ahead";
        else if (revenuePct >= expectedPct * 0.85) status = "on-track";
        else status = "behind";
      }
      
      result.push({
        month,
        monthLabel: MONTH_LABELS[month - 1],
        revenue,
        revenueTarget,
        revenuePct,
        spend,
        spendTarget,
        spendPct,
        orders,
        sessions,
        roas,
        convRate,
        ticket,
        status,
      });
    }
    
    return result;
  }, [monthlyData, targetsData, year]);

  const totals = useMemo<YearlyTotals>(() => {
    const completed = monthlyMetrics.filter(m => m.status !== "pending");
    
    return {
      revenue: monthlyMetrics.reduce((acc, m) => acc + m.revenue, 0),
      revenueTarget: monthlyMetrics.reduce((acc, m) => acc + m.revenueTarget, 0),
      spend: monthlyMetrics.reduce((acc, m) => acc + m.spend, 0),
      spendTarget: monthlyMetrics.reduce((acc, m) => acc + m.spendTarget, 0),
      orders: monthlyMetrics.reduce((acc, m) => acc + m.orders, 0),
      sessions: monthlyMetrics.reduce((acc, m) => acc + m.sessions, 0),
      avgRoas: completed.length > 0 
        ? completed.reduce((acc, m) => acc + m.roas, 0) / completed.length 
        : 0,
      avgConvRate: completed.length > 0 
        ? completed.reduce((acc, m) => acc + m.convRate, 0) / completed.length 
        : 0,
      avgTicket: completed.length > 0 
        ? completed.reduce((acc, m) => acc + m.ticket, 0) / completed.length 
        : 0,
      completedMonths: completed.length,
    };
  }, [monthlyMetrics]);

  return {
    monthlyMetrics,
    totals,
    isLoading: kpiLoading || targetsLoading,
    hasData: monthlyData && monthlyData.length > 0,
  };
}
