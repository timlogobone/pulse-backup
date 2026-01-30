import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { CustomerRFV } from "./useCustomerIntelligence";

export interface ChurnRiskCustomer {
  id: string;
  customer_email: string;
  customer_name: string | null;
  riskScore: number; // 0-100
  riskLevel: "high" | "medium" | "low";
  lastOrderDays: number;
  totalOrders: number;
  totalRevenue: number;
  avgTimeBetweenOrders: number | null;
  expectedNextOrder: number | null;
  daysOverdue: number | null;
}

export interface RetentionBenchmark {
  metric: string;
  bestMonth: string;
  bestValue: number;
  worstMonth: string;
  worstValue: number;
  currentValue: number;
  gap: number;
}

export interface CategoryRetention {
  category: string;
  totalCustomers: number;
  repeatCustomers: number;
  repeatRate: number;
  avgOrdersPerCustomer: number;
  totalRevenue: number;
}

export function useChurnPrediction() {
  const { currentAccount } = useApp();

  // Fetch customers
  const customersQuery = useQuery({
    queryKey: ["churn-customers", currentAccount?.id],
    queryFn: async (): Promise<CustomerRFV[]> => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("customer_rfv_summary")
        .select("*")
        .eq("account_id", currentAccount.id)
        .order("days_since_last_order", { ascending: true });

      if (error) throw error;
      return (data || []) as CustomerRFV[];
    },
    enabled: !!currentAccount?.id,
    staleTime: 10 * 60 * 1000,
  });

  // Fetch cohorts for benchmark
  const cohortsQuery = useQuery({
    queryKey: ["retention-cohorts", currentAccount?.id],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("customer_cohort_summary")
        .select("*")
        .eq("account_id", currentAccount.id)
        .order("cohort_month", { ascending: false })
        .limit(12);

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
    staleTime: 10 * 60 * 1000,
  });

  // Fetch orders for category analysis
  const ordersQuery = useQuery({
    queryKey: ["retention-orders", currentAccount?.id],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("kpi_daily_by_product")
        .select("item_category, purchase, revenue")
        .eq("account_id", currentAccount.id)
        .not("item_category", "is", null);

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
    staleTime: 10 * 60 * 1000,
  });

  const customers = customersQuery.data || [];
  const cohorts = cohortsQuery.data || [];
  const productData = ordersQuery.data || [];

  // Calculate churn risk for each customer
  const churnRiskCustomers: ChurnRiskCustomer[] = useMemo(() => {
    if (customers.length === 0) return [];

    // Calculate average time between orders for customers with 2+ orders
    const avgOrderGap = customers
      .filter(c => c.time_to_2nd_order !== null)
      .reduce((sum, c) => sum + (c.time_to_2nd_order || 0), 0) / 
      (customers.filter(c => c.time_to_2nd_order !== null).length || 1);

    return customers.map(customer => {
      // Calculate risk score (0-100)
      let riskScore = 0;

      // Recency factor (50% weight)
      // If days since last order > 90, high risk
      if (customer.days_since_last_order > 180) {
        riskScore += 50;
      } else if (customer.days_since_last_order > 90) {
        riskScore += 35;
      } else if (customer.days_since_last_order > 60) {
        riskScore += 20;
      } else if (customer.days_since_last_order > 30) {
        riskScore += 10;
      }

      // Frequency factor (30% weight)
      // Less orders = higher risk
      if (customer.total_orders === 1) {
        riskScore += 30;
      } else if (customer.total_orders === 2) {
        riskScore += 15;
      } else if (customer.total_orders <= 4) {
        riskScore += 5;
      }

      // Expected order overdue factor (20% weight)
      const expectedGap = customer.time_to_2nd_order || avgOrderGap;
      const daysOverdue = customer.days_since_last_order - expectedGap;
      
      if (daysOverdue > 60) {
        riskScore += 20;
      } else if (daysOverdue > 30) {
        riskScore += 15;
      } else if (daysOverdue > 0) {
        riskScore += 5;
      }

      // Classify risk level
      let riskLevel: "high" | "medium" | "low";
      if (riskScore >= 60) {
        riskLevel = "high";
      } else if (riskScore >= 30) {
        riskLevel = "medium";
      } else {
        riskLevel = "low";
      }

      return {
        id: customer.id,
        customer_email: customer.customer_email,
        customer_name: customer.customer_name,
        riskScore,
        riskLevel,
        lastOrderDays: customer.days_since_last_order,
        totalOrders: customer.total_orders,
        totalRevenue: customer.total_revenue,
        avgTimeBetweenOrders: customer.time_to_2nd_order,
        expectedNextOrder: customer.time_to_2nd_order 
          ? customer.days_since_last_order + customer.time_to_2nd_order 
          : null,
        daysOverdue: daysOverdue > 0 ? daysOverdue : null,
      };
    }).sort((a, b) => b.riskScore - a.riskScore);
  }, [customers]);

  // Calculate retention benchmarks
  const retentionBenchmarks: RetentionBenchmark[] = useMemo(() => {
    if (cohorts.length === 0) return [];

    const formatMonth = (dateStr: string) => {
      const date = new Date(dateStr);
      return date.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" });
    };

    // Find best and worst for 30d retention
    const best30 = cohorts.reduce((best, c) => 
      (c.repurchase_30d_rate || 0) > (best.repurchase_30d_rate || 0) ? c : best
    , cohorts[0]);
    
    const worst30 = cohorts.reduce((worst, c) => 
      (c.repurchase_30d_rate || 0) < (worst.repurchase_30d_rate || 0) ? c : worst
    , cohorts[0]);

    const current30 = cohorts[0]?.repurchase_30d_rate || 0;

    // Find best and worst for 90d retention
    const best90 = cohorts.reduce((best, c) => 
      (c.repurchase_90d_rate || 0) > (best.repurchase_90d_rate || 0) ? c : best
    , cohorts[0]);
    
    const worst90 = cohorts.reduce((worst, c) => 
      (c.repurchase_90d_rate || 0) < (worst.repurchase_90d_rate || 0) ? c : worst
    , cohorts[0]);

    const current90 = cohorts[0]?.repurchase_90d_rate || 0;

    // Find best and worst for LTV
    const bestLTV = cohorts.reduce((best, c) => 
      (c.cohort_aov || 0) > (best.cohort_aov || 0) ? c : best
    , cohorts[0]);
    
    const worstLTV = cohorts.reduce((worst, c) => 
      (c.cohort_aov || 0) < (worst.cohort_aov || 0) ? c : worst
    , cohorts[0]);

    const currentLTV = cohorts[0]?.cohort_aov || 0;

    return [
      {
        metric: "Recompra 30 dias",
        bestMonth: formatMonth(best30.cohort_month),
        bestValue: best30.repurchase_30d_rate || 0,
        worstMonth: formatMonth(worst30.cohort_month),
        worstValue: worst30.repurchase_30d_rate || 0,
        currentValue: current30,
        gap: (best30.repurchase_30d_rate || 0) - current30,
      },
      {
        metric: "Recompra 90 dias",
        bestMonth: formatMonth(best90.cohort_month),
        bestValue: best90.repurchase_90d_rate || 0,
        worstMonth: formatMonth(worst90.cohort_month),
        worstValue: worst90.repurchase_90d_rate || 0,
        currentValue: current90,
        gap: (best90.repurchase_90d_rate || 0) - current90,
      },
      {
        metric: "Ticket Médio Cohort",
        bestMonth: formatMonth(bestLTV.cohort_month),
        bestValue: bestLTV.cohort_aov || 0,
        worstMonth: formatMonth(worstLTV.cohort_month),
        worstValue: worstLTV.cohort_aov || 0,
        currentValue: currentLTV,
        gap: (bestLTV.cohort_aov || 0) - currentLTV,
      },
    ];
  }, [cohorts]);

  // Calculate retention by category (approximation using product data)
  const categoryRetention: CategoryRetention[] = useMemo(() => {
    if (productData.length === 0) return [];

    // Group by category
    const categoryStats: Record<string, { purchases: number; revenue: number }> = {};
    
    productData.forEach(item => {
      const cat = item.item_category || "Outros";
      if (!categoryStats[cat]) {
        categoryStats[cat] = { purchases: 0, revenue: 0 };
      }
      categoryStats[cat].purchases += item.purchase || 0;
      categoryStats[cat].revenue += Number(item.revenue) || 0;
    });

    // Convert to array and calculate derived metrics
    return Object.entries(categoryStats)
      .map(([category, stats]) => ({
        category,
        totalCustomers: Math.ceil(stats.purchases * 0.7), // Approximation
        repeatCustomers: Math.ceil(stats.purchases * 0.2), // Approximation
        repeatRate: 28.5, // Would need actual customer-level data per category
        avgOrdersPerCustomer: stats.purchases > 0 ? 1.4 : 0, // Approximation
        totalRevenue: stats.revenue,
      }))
      .filter(c => c.totalCustomers > 0)
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, 10);
  }, [productData]);

  // Summary stats
  const stats = useMemo(() => {
    const highRisk = churnRiskCustomers.filter(c => c.riskLevel === "high").length;
    const mediumRisk = churnRiskCustomers.filter(c => c.riskLevel === "medium").length;
    const lowRisk = churnRiskCustomers.filter(c => c.riskLevel === "low").length;
    
    const highRiskRevenue = churnRiskCustomers
      .filter(c => c.riskLevel === "high")
      .reduce((sum, c) => sum + c.totalRevenue, 0);

    return {
      totalCustomers: customers.length,
      highRisk,
      highRiskPct: customers.length > 0 ? (highRisk / customers.length) * 100 : 0,
      mediumRisk,
      mediumRiskPct: customers.length > 0 ? (mediumRisk / customers.length) * 100 : 0,
      lowRisk,
      lowRiskPct: customers.length > 0 ? (lowRisk / customers.length) * 100 : 0,
      highRiskRevenue,
      avgRiskScore: churnRiskCustomers.length > 0
        ? churnRiskCustomers.reduce((sum, c) => sum + c.riskScore, 0) / churnRiskCustomers.length
        : 0,
    };
  }, [churnRiskCustomers, customers]);

  return {
    churnRiskCustomers,
    retentionBenchmarks,
    categoryRetention,
    stats,
    isLoading: customersQuery.isLoading || cohortsQuery.isLoading || ordersQuery.isLoading,
  };
}
