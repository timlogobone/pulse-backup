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
  newCustomers: number;
  daysWithData: number;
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

      // Fetch KPI summary and new customers in parallel
      const [kpiResult, customersResult] = await Promise.all([
        supabase
          .from("monthly_kpi_summary")
          .select("*")
          .eq("account_id", accountId)
          .or(
            `and(year.eq.${startYear},month.gte.${startMonth}),year.gt.${startYear}`
          )
          .order("year", { ascending: true })
          .order("month", { ascending: true }),
        // Fetch all customers with first_order_date to count new customers per month
        fetchAllCustomers(accountId),
      ]);

      if (kpiResult.error) {
        console.error("Error fetching monthly trends:", kpiResult.error);
        throw kpiResult.error;
      }

      const data = kpiResult.data;
      if (!data || data.length === 0) return [];

      // Build a map of new customers per month: "YYYY-MM" -> count
      const newCustomersMap = buildNewCustomersMap(customersResult);

      // Transform data
      return data.map((row) => {
        const date = new Date(row.year || 2025, (row.month || 1) - 1, 1);
        const sessions = Number(row.sessions) || 0;
        const orders = Number(row.orders_paid) || 0;
        const revenue = Number(row.revenue) || 0;
        const spend = Number(row.spend) || 0;
        const daysWithData = Number(row.days_with_data) || 0;

        const monthKey = `${row.year}-${String(row.month).padStart(2, "0")}`;
        const newCustomers = newCustomersMap.get(monthKey) || 0;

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
          cac: newCustomers > 0 ? spend / newCustomers : 0,
          newCustomers,
          daysWithData,
        };
      });
    },
    enabled: !!accountId,
    staleTime: 5 * 60 * 1000,
  });
}

// Paginated fetch of customer_rfv_summary (first_order_date only)
async function fetchAllCustomers(accountId: string) {
  const PAGE_SIZE = 1000;
  let allCustomers: { first_order_date: string }[] = [];
  let from = 0;
  let hasMore = true;

  while (hasMore) {
    const { data, error } = await supabase
      .from("customer_rfv_summary")
      .select("first_order_date")
      .eq("account_id", accountId)
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      console.error("Error fetching customers for CAC:", error);
      break;
    }

    if (data && data.length > 0) {
      allCustomers = allCustomers.concat(data);
      from += PAGE_SIZE;
      hasMore = data.length === PAGE_SIZE;
    } else {
      hasMore = false;
    }
  }

  return allCustomers;
}

// Group customers by their first_order_date month
function buildNewCustomersMap(
  customers: { first_order_date: string }[]
): Map<string, number> {
  const map = new Map<string, number>();

  for (const c of customers) {
    if (!c.first_order_date) continue;
    const d = new Date(c.first_order_date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    map.set(key, (map.get(key) || 0) + 1);
  }

  return map;
}
