import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { CohortSummary } from "./useCustomerIntelligence";

export interface CohortHeatmapData {
  cohortMonth: string;
  cohortLabel: string;
  acquired: number;
  months: { month: number; rate: number | null; count: number }[];
}

export interface SurvivalCurveData {
  cohortMonth: string;
  cohortLabel: string;
  color: string;
  points: { day: number; survivalRate: number }[];
}

export interface CohortLTVData {
  cohortMonth: string;
  cohortLabel: string;
  avgLTV: number;
  totalRevenue: number;
  customers: number;
}

// Colors for different cohorts
const COHORT_COLORS = [
  "hsl(142, 76%, 36%)", // green
  "hsl(217, 91%, 60%)", // blue
  "hsl(262, 83%, 58%)", // purple
  "hsl(38, 92%, 50%)",  // amber
  "hsl(0, 84%, 60%)",   // red
  "hsl(190, 90%, 50%)", // cyan
];

export function useCohortAnalysis() {
  const { currentAccount } = useApp();

  // Fetch cohorts
  const cohortsQuery = useQuery({
    queryKey: ["cohort-analysis", currentAccount?.id],
    queryFn: async (): Promise<CohortSummary[]> => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("customer_cohort_summary")
        .select("*")
        .eq("account_id", currentAccount.id)
        .order("cohort_month", { ascending: false })
        .limit(12);

      if (error) throw error;
      return (data || []) as CohortSummary[];
    },
    enabled: !!currentAccount?.id,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });

  // Fetch raw order data for survival curves
  const ordersQuery = useQuery({
    queryKey: ["cohort-orders", currentAccount?.id],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("customer_rfv_summary")
        .select("customer_email, first_order_date, last_order_date, total_orders, total_revenue, days_since_last_order")
        .eq("account_id", currentAccount.id);

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
    staleTime: 10 * 60 * 1000,
  });

  const cohorts = cohortsQuery.data || [];
  const customers = ordersQuery.data || [];

  // Generate heatmap data (M0, M1, M2... based on available data)
  const heatmapData: CohortHeatmapData[] = useMemo(() => {
    return cohorts.slice(0, 12).map(cohort => {
      const date = new Date(cohort.cohort_month);
      const label = date.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" });
      
      // We have 30/60/90 day data, convert to approximate monthly
      return {
        cohortMonth: cohort.cohort_month,
        cohortLabel: label,
        acquired: cohort.acquired_customers,
        months: [
          { month: 0, rate: 100, count: cohort.acquired_customers },
          { month: 1, rate: cohort.repurchase_30d_rate, count: cohort.repurchase_30d_count },
          { month: 2, rate: cohort.repurchase_60d_rate, count: cohort.repurchase_60d_count },
          { month: 3, rate: cohort.repurchase_90d_rate, count: cohort.repurchase_90d_count },
        ],
      };
    }).reverse();
  }, [cohorts]);

  // Generate survival curves
  const survivalCurves: SurvivalCurveData[] = useMemo(() => {
    // Group customers by cohort month
    const cohortGroups: Record<string, typeof customers> = {};
    
    customers.forEach(customer => {
      const firstDate = new Date(customer.first_order_date);
      const cohortKey = `${firstDate.getFullYear()}-${String(firstDate.getMonth() + 1).padStart(2, '0')}`;
      
      if (!cohortGroups[cohortKey]) {
        cohortGroups[cohortKey] = [];
      }
      cohortGroups[cohortKey].push(customer);
    });

    // Get last 6 cohorts with at least 10 customers
    const sortedCohorts = Object.entries(cohortGroups)
      .filter(([_, custs]) => custs.length >= 10)
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 6);

    return sortedCohorts.map(([cohortKey, custs], index) => {
      const date = new Date(cohortKey + "-01");
      const label = date.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" });
      
      // Calculate survival at different day points (active = purchased recently or is new)
      const totalCustomers = custs.length;
      const points: { day: number; survivalRate: number }[] = [];
      
      const dayPoints = [0, 30, 60, 90, 120, 180];
      
      dayPoints.forEach(dayThreshold => {
        // Count customers who are still "alive" (last order within dayThreshold from today)
        // OR whose first order was less than dayThreshold days ago
        const activeCount = custs.filter(c => {
          const daysSinceFirst = Math.floor(
            (new Date().getTime() - new Date(c.first_order_date).getTime()) / (1000 * 60 * 60 * 24)
          );
          
          // If customer is newer than the threshold, they're considered alive
          if (daysSinceFirst < dayThreshold) return true;
          
          // Otherwise, they're alive if they've ordered within dayThreshold days
          return c.days_since_last_order <= dayThreshold;
        }).length;
        
        points.push({
          day: dayThreshold,
          survivalRate: (activeCount / totalCustomers) * 100,
        });
      });

      return {
        cohortMonth: cohortKey,
        cohortLabel: label,
        color: COHORT_COLORS[index % COHORT_COLORS.length],
        points,
      };
    });
  }, [customers]);

  // Generate LTV by cohort
  const cohortLTVData: CohortLTVData[] = useMemo(() => {
    return cohorts.slice(0, 12).map(cohort => {
      const date = new Date(cohort.cohort_month);
      const label = date.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" });
      
      return {
        cohortMonth: cohort.cohort_month,
        cohortLabel: label,
        avgLTV: cohort.cohort_aov,
        totalRevenue: cohort.cohort_revenue,
        customers: cohort.acquired_customers,
      };
    }).reverse();
  }, [cohorts]);

  // Summary stats
  const stats = useMemo(() => {
    if (cohorts.length === 0) return null;
    
    const avgRetention30d = cohorts.reduce((sum, c) => sum + (c.repurchase_30d_rate || 0), 0) / cohorts.length;
    const avgRetention90d = cohorts.reduce((sum, c) => sum + (c.repurchase_90d_rate || 0), 0) / cohorts.length;
    
    const bestCohort = cohorts.reduce((best, c) => 
      (c.repurchase_30d_rate || 0) > (best.repurchase_30d_rate || 0) ? c : best
    , cohorts[0]);
    
    const worstCohort = cohorts.reduce((worst, c) => 
      (c.repurchase_30d_rate || 0) < (worst.repurchase_30d_rate || 0) ? c : worst
    , cohorts[0]);
    
    const totalCustomers = cohorts.reduce((sum, c) => sum + c.acquired_customers, 0);
    const totalRevenue = cohorts.reduce((sum, c) => sum + c.cohort_revenue, 0);
    
    return {
      avgRetention30d,
      avgRetention90d,
      bestCohort: {
        month: bestCohort.cohort_month,
        rate: bestCohort.repurchase_30d_rate || 0,
      },
      worstCohort: {
        month: worstCohort.cohort_month,
        rate: worstCohort.repurchase_30d_rate || 0,
      },
      totalCustomers,
      totalRevenue,
      avgLTV: totalCustomers > 0 ? totalRevenue / totalCustomers : 0,
    };
  }, [cohorts]);

  return {
    cohorts,
    heatmapData,
    survivalCurves,
    cohortLTVData,
    stats,
    isLoading: cohortsQuery.isLoading || ordersQuery.isLoading,
  };
}
