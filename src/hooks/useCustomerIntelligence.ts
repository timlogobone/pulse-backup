import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { toast } from "sonner";

export interface CustomerRFV {
  id: string;
  customer_email: string;
  customer_name: string | null;
  city: string | null;
  state: string | null;
  first_order_date: string;
  last_order_date: string;
  days_since_last_order: number;
  total_orders: number;
  total_revenue: number;
  avg_ticket: number;
  time_to_2nd_order: number | null;
  time_to_3rd_order: number | null;
  time_to_4th_order: number | null;
  r_score: number;
  f_score: number;
  v_score: number;
  rfv_score: string | null;
  cluster: string;
  updated_at: string;
}

export interface CohortSummary {
  id: string;
  cohort_month: string;
  acquired_customers: number;
  repurchase_30d_count: number;
  repurchase_60d_count: number;
  repurchase_90d_count: number;
  cohort_revenue: number;
  cohort_aov: number;
  repurchase_30d_rate: number | null;
  repurchase_60d_rate: number | null;
  repurchase_90d_rate: number | null;
}

export interface ClusterSummary {
  cluster: string;
  customers_count: number;
  total_revenue: number;
  total_orders: number;
  avg_ticket: number;
  avg_r_days: number;
  avg_f: number;
  avg_v: number;
}

export interface HealthKPIs {
  totalCustomers: number;
  activeCustomers: number;
  recurringCustomers: number;
  recurringPct: number;
  revenueRecurring: number;
  revenueNew: number;
  avgTicketRecurring: number;
  avgTimeToSecondOrder: number | null;
  avgTimeToThirdOrder: number | null;
  avgTimeToFourthOrder: number | null;
  customersAtRisk: number;
  customersAtRiskPct: number;
  customersLost: number;
  customersLostPct: number;
  oneTimers: number;
  oneTimersPct: number;
}

export interface RetentionMetrics {
  avgTimeTo2nd: number | null;
  avgTimeTo3rd: number | null;
  avgTimeTo4th: number | null;
  secondOrderIn30Days: number;
  secondOrderIn60Days: number;
  secondOrderIn90Days: number;
  secondOrderIn30DaysPct: number;
  secondOrderIn60DaysPct: number;
  secondOrderIn90DaysPct: number;
  customersWithSecondOrder: number;
}

export const CLUSTER_LABELS: Record<string, { label: string; color: string; description: string }> = {
  vip: { label: "VIP", color: "hsl(142, 76%, 36%)", description: "Clientes de alto valor e frequência" },
  ativo_recorrente: { label: "Ativo Recorrente", color: "hsl(217, 91%, 60%)", description: "Compram regularmente" },
  novo: { label: "Novo", color: "hsl(262, 83%, 58%)", description: "Primeira compra recente" },
  one_timer_sumindo: { label: "One-timer Sumindo", color: "hsl(38, 92%, 50%)", description: "1 compra há +30 dias" },
  em_risco: { label: "Em Risco", color: "hsl(25, 95%, 53%)", description: "Bom histórico, afastando" },
  perdido: { label: "Perdido", color: "hsl(0, 84%, 60%)", description: "Churn consolidado" },
  outros: { label: "Outros", color: "hsl(220, 9%, 46%)", description: "Não classificado" },
};

export function useCustomerIntelligence() {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();

  // Fetch all customer RFV data
  const customersQuery = useQuery({
    queryKey: ["customer-rfv", currentAccount?.id],
    queryFn: async (): Promise<CustomerRFV[]> => {
      if (!currentAccount?.id) return [];

      const PAGE_SIZE = 1000;
      let allData: CustomerRFV[] = [];
      let from = 0;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from("customer_rfv_summary")
          .select("*")
          .eq("account_id", currentAccount.id)
          .order("total_revenue", { ascending: false })
          .range(from, from + PAGE_SIZE - 1);

        if (error) throw error;
        const rows = (data || []) as CustomerRFV[];
        allData = allData.concat(rows);
        hasMore = rows.length === PAGE_SIZE;
        from += PAGE_SIZE;
      }

      return allData;
    },
    enabled: !!currentAccount?.id,
  });

  // Fetch cohort summary
  const cohortsQuery = useQuery({
    queryKey: ["customer-cohorts", currentAccount?.id],
    queryFn: async (): Promise<CohortSummary[]> => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("customer_cohort_summary")
        .select("*")
        .eq("account_id", currentAccount.id)
        .order("cohort_month", { ascending: false });

      if (error) throw error;
      return (data || []) as CohortSummary[];
    },
    enabled: !!currentAccount?.id,
  });

  // Refresh mutation
  const refreshMutation = useMutation({
    mutationFn: async () => {
      if (!currentAccount?.id) throw new Error("No account selected");

      // Refresh RFV
      const { data: rfvResult, error: rfvError } = await supabase.rpc(
        "refresh_customer_rfv_summary",
        { _account_id: currentAccount.id }
      );
      if (rfvError) throw rfvError;

      // Refresh Cohorts
      const { data: cohortResult, error: cohortError } = await supabase.rpc(
        "refresh_customer_cohort_summary",
        { _account_id: currentAccount.id }
      );
      if (cohortError) throw cohortError;

      return { rfv: rfvResult, cohort: cohortResult };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["customer-rfv"] });
      queryClient.invalidateQueries({ queryKey: ["customer-cohorts"] });
      const rfvCount = (data.rfv as any)?.customers_processed || 0;
      toast.success(`Base atualizada: ${rfvCount} clientes processados`);
    },
    onError: (error: Error) => {
      toast.error(`Erro ao atualizar: ${error.message}`);
    },
  });

  // Calculate derived metrics
  const customers = customersQuery.data || [];
  
  const healthKPIs: HealthKPIs = {
    totalCustomers: customers.length,
    activeCustomers: customers.filter(c => c.days_since_last_order <= 90).length,
    recurringCustomers: customers.filter(c => c.total_orders >= 2).length,
    recurringPct: customers.length > 0 
      ? (customers.filter(c => c.total_orders >= 2).length / customers.length) * 100 
      : 0,
    revenueRecurring: customers.filter(c => c.total_orders >= 2).reduce((sum, c) => sum + c.total_revenue, 0),
    revenueNew: customers.filter(c => c.total_orders === 1).reduce((sum, c) => sum + c.total_revenue, 0),
    avgTicketRecurring: (() => {
      const recurring = customers.filter(c => c.total_orders >= 2);
      return recurring.length > 0
        ? recurring.reduce((sum, c) => sum + c.avg_ticket, 0) / recurring.length
        : 0;
    })(),
    avgTimeToSecondOrder: (() => {
      const withSecond = customers.filter(c => c.time_to_2nd_order !== null);
      return withSecond.length > 0
        ? withSecond.reduce((sum, c) => sum + (c.time_to_2nd_order || 0), 0) / withSecond.length
        : null;
    })(),
    avgTimeToThirdOrder: (() => {
      const withThird = customers.filter(c => c.time_to_3rd_order !== null);
      return withThird.length > 0
        ? withThird.reduce((sum, c) => sum + (c.time_to_3rd_order || 0), 0) / withThird.length
        : null;
    })(),
    avgTimeToFourthOrder: (() => {
      const withFourth = customers.filter(c => c.time_to_4th_order !== null);
      return withFourth.length > 0
        ? withFourth.reduce((sum, c) => sum + (c.time_to_4th_order || 0), 0) / withFourth.length
        : null;
    })(),
    customersAtRisk: customers.filter(c => c.cluster === "em_risco").length,
    customersAtRiskPct: customers.length > 0 
      ? (customers.filter(c => c.cluster === "em_risco").length / customers.length) * 100 
      : 0,
    customersLost: customers.filter(c => c.cluster === "perdido").length,
    customersLostPct: customers.length > 0 
      ? (customers.filter(c => c.cluster === "perdido").length / customers.length) * 100 
      : 0,
    oneTimers: customers.filter(c => c.total_orders === 1).length,
    oneTimersPct: customers.length > 0 
      ? (customers.filter(c => c.total_orders === 1).length / customers.length) * 100 
      : 0,
  };

  const retentionMetrics: RetentionMetrics = (() => {
    const withSecondOrder = customers.filter(c => c.time_to_2nd_order !== null);
    const in30 = withSecondOrder.filter(c => (c.time_to_2nd_order || 0) <= 30).length;
    const in60 = withSecondOrder.filter(c => (c.time_to_2nd_order || 0) <= 60).length;
    const in90 = withSecondOrder.filter(c => (c.time_to_2nd_order || 0) <= 90).length;
    const oneTimers = customers.filter(c => c.total_orders === 1).length;
    const totalEligible = oneTimers + withSecondOrder.length;

    return {
      avgTimeTo2nd: healthKPIs.avgTimeToSecondOrder,
      avgTimeTo3rd: healthKPIs.avgTimeToThirdOrder,
      avgTimeTo4th: healthKPIs.avgTimeToFourthOrder,
      secondOrderIn30Days: in30,
      secondOrderIn60Days: in60,
      secondOrderIn90Days: in90,
      secondOrderIn30DaysPct: totalEligible > 0 ? (in30 / totalEligible) * 100 : 0,
      secondOrderIn60DaysPct: totalEligible > 0 ? (in60 / totalEligible) * 100 : 0,
      secondOrderIn90DaysPct: totalEligible > 0 ? (in90 / totalEligible) * 100 : 0,
      customersWithSecondOrder: withSecondOrder.length,
    };
  })();

  const clusterSummaries: ClusterSummary[] = Object.keys(CLUSTER_LABELS).map(cluster => {
    const clusterCustomers = customers.filter(c => c.cluster === cluster);
    return {
      cluster,
      customers_count: clusterCustomers.length,
      total_revenue: clusterCustomers.reduce((sum, c) => sum + c.total_revenue, 0),
      total_orders: clusterCustomers.reduce((sum, c) => sum + c.total_orders, 0),
      avg_ticket: clusterCustomers.length > 0
        ? clusterCustomers.reduce((sum, c) => sum + c.avg_ticket, 0) / clusterCustomers.length
        : 0,
      avg_r_days: clusterCustomers.length > 0
        ? clusterCustomers.reduce((sum, c) => sum + c.days_since_last_order, 0) / clusterCustomers.length
        : 0,
      avg_f: clusterCustomers.length > 0
        ? clusterCustomers.reduce((sum, c) => sum + c.total_orders, 0) / clusterCustomers.length
        : 0,
      avg_v: clusterCustomers.length > 0
        ? clusterCustomers.reduce((sum, c) => sum + c.total_revenue, 0) / clusterCustomers.length
        : 0,
    };
  }).filter(c => c.customers_count > 0);

  return {
    customers,
    cohorts: cohortsQuery.data || [],
    healthKPIs,
    retentionMetrics,
    clusterSummaries,
    isLoading: customersQuery.isLoading || cohortsQuery.isLoading,
    isRefreshing: refreshMutation.isPending,
    refresh: refreshMutation.mutate,
    lastUpdated: customers.length > 0 ? customers[0].updated_at : null,
  };
}
