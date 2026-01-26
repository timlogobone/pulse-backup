import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { subMonths, format } from "date-fns";
import { ptBR } from "date-fns/locale";

export interface MonthlyTrendData {
  month: string; // "Jan/25", "Fev/25", etc.
  year: number;
  monthNum: number;
  sessions: number;
  orders: number;
  revenue: number;
  spend: number;
  roas: number;
  ticket: number;
  convRate: number;
  cps: number;
  cpa: number;
  cac: number;
}

export function useMonthlyTrends() {
  const { currentAccount } = useApp();
  const accountId = currentAccount?.id;

  return useQuery({
    queryKey: ["monthly-trends", accountId],
    queryFn: async (): Promise<MonthlyTrendData[]> => {
      if (!accountId) return [];

      // Calculate 12 months range
      const today = new Date();
      const startDate = subMonths(today, 11);
      const startYear = startDate.getFullYear();
      const startMonth = startDate.getMonth() + 1;

      const { data, error } = await supabase
        .from("monthly_kpi_summary")
        .select("*")
        .eq("account_id", accountId)
        .or(
          `and(year.eq.${startYear},month.gte.${startMonth}),year.gt.${startYear}`
        )
        .order("year", { ascending: true })
        .order("month", { ascending: true });

      if (error) {
        console.error("Error fetching monthly trends:", error);
        throw error;
      }

      if (!data || data.length === 0) return [];

      // Transform data
      return data.map((row) => {
        const date = new Date(row.year || 2025, (row.month || 1) - 1, 1);
        const sessions = Number(row.sessions) || 0;
        const orders = Number(row.orders_paid) || 0;
        const revenue = Number(row.revenue) || 0;
        const spend = Number(row.spend) || 0;

        return {
          month: format(date, "MMM/yy", { locale: ptBR }),
          year: row.year || 2025,
          monthNum: row.month || 1,
          sessions,
          orders,
          revenue,
          spend,
          roas: spend > 0 ? revenue / spend : 0,
          ticket: orders > 0 ? revenue / orders : 0,
          convRate: sessions > 0 ? (orders / sessions) * 100 : 0,
          cps: sessions > 0 ? spend / sessions : 0,
          cpa: orders > 0 ? spend / orders : 0,
          cac: orders > 0 ? spend / orders : 0,
        };
      });
    },
    enabled: !!accountId,
    staleTime: 5 * 60 * 1000,
  });
}
