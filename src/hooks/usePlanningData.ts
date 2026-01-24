import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { toast } from "sonner";

export interface PlanDrivers {
  id?: string;
  account_id: string;
  year: number;
  retention_rate: number | null;
  approval_rate: number | null;
  conversion_rate: number | null;
  avg_ticket: number | null;
  cps_media: number | null;
}

export interface MonthTarget {
  id?: string;
  account_id: string;
  year: number;
  month: number;
  target_revenue: number;
  target_spend: number;
  target_orders: number;
  target_sessions: number;
}

export interface MonthlyExecuted {
  year: number;
  month: number;
  revenue: number;
  spend: number;
  sessions: number;
  orders_paid: number;
  orders_approved: number;
  conv_rate: number;
  approval_rate: number;
  avg_ticket: number;
  cps: number;
  roas: number;
}

export interface PlanningRow {
  month: number;
  monthName: string;
  quarter: number;
  // Planned
  planned: {
    revenue: number;
    spend: number;
    orders: number;
    sessions: number;
    roas: number;
    convRate: number;
    approvalRate: number;
    ticket: number;
    cps: number;
  };
  // Executed (actual data from kpi_daily)
  executed: {
    revenue: number;
    spend: number;
    orders: number;
    sessions: number;
    roas: number;
    convRate: number;
    approvalRate: number;
    ticket: number;
    cps: number;
  };
  // Variance
  variance: {
    revenue: number;
    spend: number;
    orders: number;
    roas: number;
  };
}

export interface QuarterlyData {
  quarter: number;
  label: string;
  months: number[];
  planned: {
    revenue: number;
    spend: number;
    orders: number;
    sessions: number;
    roas: number;
  };
  executed: {
    revenue: number;
    spend: number;
    orders: number;
    sessions: number;
    roas: number;
  };
}

const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

const QUARTERS = [
  { quarter: 1, label: "Q1", months: [1, 2, 3] },
  { quarter: 2, label: "Q2", months: [4, 5, 6] },
  { quarter: 3, label: "Q3", months: [7, 8, 9] },
  { quarter: 4, label: "Q4", months: [10, 11, 12] },
];

export function usePlanDrivers(year: number) {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["plan-drivers", currentAccount?.id, year],
    queryFn: async () => {
      if (!currentAccount?.id) return null;
      
      const { data, error } = await supabase
        .from("plan_drivers")
        .select("*")
        .eq("account_id", currentAccount.id)
        .eq("year", year)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!currentAccount?.id,
  });

  const mutation = useMutation({
    mutationFn: async (drivers: Partial<PlanDrivers>) => {
      if (!currentAccount?.id) throw new Error("Conta não selecionada");

      const payload = {
        account_id: currentAccount.id,
        year,
        retention_rate: drivers.retention_rate,
        approval_rate: drivers.approval_rate,
        conversion_rate: drivers.conversion_rate,
        avg_ticket: drivers.avg_ticket,
        cps_media: drivers.cps_media,
      };

      const { data, error } = await supabase
        .from("plan_drivers")
        .upsert(payload, { onConflict: "account_id,year" })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plan-drivers", currentAccount?.id, year] });
      toast.success("Drivers salvos com sucesso!");
    },
    onError: (error) => {
      toast.error("Erro ao salvar drivers: " + error.message);
    },
  });

  return { ...query, saveDrivers: mutation.mutate, isSaving: mutation.isPending };
}

export function useMonthTargets(year: number) {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["month-targets", currentAccount?.id, year],
    queryFn: async () => {
      if (!currentAccount?.id) return [];
      
      const { data, error } = await supabase
        .from("plan_month_targets")
        .select("*")
        .eq("account_id", currentAccount.id)
        .eq("year", year)
        .order("month");

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
  });

  const mutation = useMutation({
    mutationFn: async (targets: MonthTarget[]) => {
      if (!currentAccount?.id) throw new Error("Conta não selecionada");

      const payload = targets.map((t) => ({
        account_id: currentAccount.id,
        year,
        month: t.month,
        target_revenue: t.target_revenue || 0,
        target_spend: t.target_spend || 0,
        target_orders: t.target_orders || 0,
        target_sessions: t.target_sessions || 0,
      }));

      const { error } = await supabase
        .from("plan_month_targets")
        .upsert(payload, { onConflict: "account_id,year,month" });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["month-targets", currentAccount?.id, year] });
      toast.success("Metas salvas com sucesso!");
    },
    onError: (error) => {
      toast.error("Erro ao salvar metas: " + error.message);
    },
  });

  return { ...query, saveTargets: mutation.mutate, isSaving: mutation.isPending };
}

export function useMonthlyExecuted(year: number) {
  const { currentAccount } = useApp();

  return useQuery({
    queryKey: ["monthly-executed", currentAccount?.id, year],
    queryFn: async () => {
      if (!currentAccount?.id) return [];
      
      const { data, error } = await supabase
        .from("monthly_kpi_summary")
        .select("*")
        .eq("account_id", currentAccount.id)
        .eq("year", year);

      if (error) throw error;
      return (data || []) as MonthlyExecuted[];
    },
    enabled: !!currentAccount?.id,
  });
}

export function useHistoricalData(years: number[]) {
  const { currentAccount } = useApp();

  return useQuery({
    queryKey: ["historical-planning", currentAccount?.id, years],
    queryFn: async () => {
      if (!currentAccount?.id || years.length === 0) return {};
      
      const [targetsResult, executedResult] = await Promise.all([
        supabase
          .from("plan_month_targets")
          .select("*")
          .eq("account_id", currentAccount.id)
          .in("year", years),
        supabase
          .from("monthly_kpi_summary")
          .select("*")
          .eq("account_id", currentAccount.id)
          .in("year", years),
      ]);

      if (targetsResult.error) throw targetsResult.error;
      if (executedResult.error) throw executedResult.error;

      const historical: Record<number, { targets: MonthTarget[]; executed: MonthlyExecuted[] }> = {};
      
      years.forEach((year) => {
        historical[year] = {
          targets: (targetsResult.data || []).filter((t) => t.year === year),
          executed: (executedResult.data || []).filter((e) => e.year === year) as MonthlyExecuted[],
        };
      });

      return historical;
    },
    enabled: !!currentAccount?.id && years.length > 0,
  });
}

export function usePlanningData(year: number) {
  const { currentAccount } = useApp();
  const driversQuery = usePlanDrivers(year);
  const targetsQuery = useMonthTargets(year);
  const executedQuery = useMonthlyExecuted(year);
  
  const previousYears = [year - 1, year - 2].filter((y) => y >= 2020);
  const historicalQuery = useHistoricalData(previousYears);

  const isLoading = driversQuery.isLoading || targetsQuery.isLoading || executedQuery.isLoading;

  // Build planning rows with planned vs executed
  const planningRows: PlanningRow[] = MONTH_NAMES.map((name, index) => {
    const month = index + 1;
    const quarter = Math.ceil(month / 3);
    
    const target = targetsQuery.data?.find((t) => t.month === month);
    const executed = executedQuery.data?.find((e) => e.month === month);
    const drivers = driversQuery.data;

    const plannedRevenue = target?.target_revenue || 0;
    const plannedSpend = target?.target_spend || 0;
    const plannedOrders = target?.target_orders || 0;
    const plannedSessions = target?.target_sessions || 0;

    const executedRevenue = Number(executed?.revenue) || 0;
    const executedSpend = Number(executed?.spend) || 0;
    const executedOrders = Number(executed?.orders_paid) || 0;
    const executedSessions = Number(executed?.sessions) || 0;

    return {
      month,
      monthName: name,
      quarter,
      planned: {
        revenue: plannedRevenue,
        spend: plannedSpend,
        orders: plannedOrders,
        sessions: plannedSessions,
        roas: plannedSpend > 0 ? plannedRevenue / plannedSpend : 0,
        convRate: drivers?.conversion_rate || 0,
        approvalRate: drivers?.approval_rate || 0,
        ticket: drivers?.avg_ticket || 0,
        cps: drivers?.cps_media || 0,
      },
      executed: {
        revenue: executedRevenue,
        spend: executedSpend,
        orders: executedOrders,
        sessions: executedSessions,
        roas: Number(executed?.roas) || 0,
        convRate: Number(executed?.conv_rate) || 0,
        approvalRate: Number(executed?.approval_rate) || 0,
        ticket: Number(executed?.avg_ticket) || 0,
        cps: Number(executed?.cps) || 0,
      },
      variance: {
        revenue: plannedRevenue > 0 ? ((executedRevenue - plannedRevenue) / plannedRevenue) * 100 : 0,
        spend: plannedSpend > 0 ? ((executedSpend - plannedSpend) / plannedSpend) * 100 : 0,
        orders: plannedOrders > 0 ? ((executedOrders - plannedOrders) / plannedOrders) * 100 : 0,
        roas: 0,
      },
    };
  });

  // Build quarterly summaries
  const quarterlyData: QuarterlyData[] = QUARTERS.map((q) => {
    const monthsData = planningRows.filter((r) => q.months.includes(r.month));
    
    const plannedRevenue = monthsData.reduce((sum, m) => sum + m.planned.revenue, 0);
    const plannedSpend = monthsData.reduce((sum, m) => sum + m.planned.spend, 0);
    const executedRevenue = monthsData.reduce((sum, m) => sum + m.executed.revenue, 0);
    const executedSpend = monthsData.reduce((sum, m) => sum + m.executed.spend, 0);

    return {
      ...q,
      planned: {
        revenue: plannedRevenue,
        spend: plannedSpend,
        orders: monthsData.reduce((sum, m) => sum + m.planned.orders, 0),
        sessions: monthsData.reduce((sum, m) => sum + m.planned.sessions, 0),
        roas: plannedSpend > 0 ? plannedRevenue / plannedSpend : 0,
      },
      executed: {
        revenue: executedRevenue,
        spend: executedSpend,
        orders: monthsData.reduce((sum, m) => sum + m.executed.orders, 0),
        sessions: monthsData.reduce((sum, m) => sum + m.executed.sessions, 0),
        roas: executedSpend > 0 ? executedRevenue / executedSpend : 0,
      },
    };
  });

  // Totals
  const totals = {
    planned: {
      revenue: planningRows.reduce((sum, r) => sum + r.planned.revenue, 0),
      spend: planningRows.reduce((sum, r) => sum + r.planned.spend, 0),
      orders: planningRows.reduce((sum, r) => sum + r.planned.orders, 0),
      sessions: planningRows.reduce((sum, r) => sum + r.planned.sessions, 0),
    },
    executed: {
      revenue: planningRows.reduce((sum, r) => sum + r.executed.revenue, 0),
      spend: planningRows.reduce((sum, r) => sum + r.executed.spend, 0),
      orders: planningRows.reduce((sum, r) => sum + r.executed.orders, 0),
      sessions: planningRows.reduce((sum, r) => sum + r.executed.sessions, 0),
    },
  };

  const totalPlannedRoas = totals.planned.spend > 0 ? totals.planned.revenue / totals.planned.spend : 0;
  const totalExecutedRoas = totals.executed.spend > 0 ? totals.executed.revenue / totals.executed.spend : 0;

  return {
    drivers: driversQuery.data,
    targets: targetsQuery.data || [],
    executed: executedQuery.data || [],
    historical: historicalQuery.data || {},
    planningRows,
    quarterlyData,
    totals: {
      ...totals,
      planned: { ...totals.planned, roas: totalPlannedRoas },
      executed: { ...totals.executed, roas: totalExecutedRoas },
    },
    isLoading,
    saveDrivers: driversQuery.saveDrivers,
    saveTargets: targetsQuery.saveTargets,
    isSaving: driversQuery.isSaving || targetsQuery.isSaving,
  };
}

export function calculateSensitivity(drivers: PlanDrivers | null, targets: MonthTarget[]) {
  if (!drivers) return [];

  const totalRevenue = targets.reduce((sum, t) => sum + (t.target_revenue || 0), 0);
  const totalSpend = targets.reduce((sum, t) => sum + (t.target_spend || 0), 0);

  const driverImpacts = [
    {
      key: "conversion_rate",
      label: "Taxa de Conversão",
      value: drivers.conversion_rate || 0,
      impact: (drivers.conversion_rate || 0) * 0.1 * totalRevenue * 0.01,
    },
    {
      key: "avg_ticket",
      label: "Ticket Médio",
      value: drivers.avg_ticket || 0,
      impact: (drivers.avg_ticket || 0) * 0.1 * (totalRevenue / (drivers.avg_ticket || 1)) * 0.01,
    },
    {
      key: "approval_rate",
      label: "Taxa de Aprovação",
      value: drivers.approval_rate || 0,
      impact: (drivers.approval_rate || 0) * 0.1 * totalRevenue * 0.008,
    },
    {
      key: "cps_media",
      label: "CPS Mídia",
      value: drivers.cps_media || 0,
      impact: -(drivers.cps_media || 0) * 0.1 * (totalSpend / (drivers.cps_media || 1)) * 0.01,
    },
    {
      key: "retention_rate",
      label: "Taxa de Retenção",
      value: drivers.retention_rate || 0,
      impact: (drivers.retention_rate || 0) * 0.1 * totalRevenue * 0.005,
    },
  ];

  return driverImpacts.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));
}
