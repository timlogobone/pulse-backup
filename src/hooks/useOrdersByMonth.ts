import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { subMonths, startOfMonth, endOfMonth, format } from "date-fns";
import { ptBR } from "date-fns/locale";

export interface OrdersByMonth {
  month: string;
  year: number;
  monthNum: number;
  count: number;
  total: number;
  aboveThreshold: number;
  aboveThresholdTotal: number;
  percentAbove: number;
}

export function useOrdersByMonth(minValue: number) {
  const { currentAccount } = useApp();
  const accountId = currentAccount?.id;

  return useQuery({
    queryKey: ["orders-by-month", accountId, minValue],
    queryFn: async (): Promise<OrdersByMonth[]> => {
      if (!accountId) return [];

      // Calculate 12 months range
      const today = new Date();
      const startDate = startOfMonth(subMonths(today, 11));
      const endDate = endOfMonth(today);

      // Fetch all paid orders in the period
      const { data, error } = await supabase
        .from("ecommerce_orders")
        .select("total, order_date, is_paid")
        .eq("account_id", accountId)
        .gte("order_date", startDate.toISOString())
        .lte("order_date", endDate.toISOString())
        .eq("is_paid", true);

      if (error) {
        console.error("Error fetching orders by month:", error);
        throw error;
      }

      if (!data || data.length === 0) return [];

      // Group orders by month
      const monthlyData: Map<string, {
        count: number;
        total: number;
        aboveThreshold: number;
        aboveThresholdTotal: number;
      }> = new Map();

      // Initialize all 12 months
      for (let i = 11; i >= 0; i--) {
        const date = subMonths(today, i);
        const key = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
        monthlyData.set(key, { count: 0, total: 0, aboveThreshold: 0, aboveThresholdTotal: 0 });
      }

      // Process orders
      data.forEach((order) => {
        const orderDate = new Date(order.order_date);
        const key = `${orderDate.getFullYear()}-${(orderDate.getMonth() + 1).toString().padStart(2, '0')}`;
        const orderTotal = Number(order.total) || 0;

        const monthData = monthlyData.get(key);
        if (monthData) {
          monthData.count++;
          monthData.total += orderTotal;
          if (orderTotal >= minValue) {
            monthData.aboveThreshold++;
            monthData.aboveThresholdTotal += orderTotal;
          }
        }
      });

      // Convert to array
      const result: OrdersByMonth[] = [];
      monthlyData.forEach((value, key) => {
        const [year, month] = key.split('-').map(Number);
        const date = new Date(year, month - 1, 1);
        
        result.push({
          month: format(date, "MMM/yy", { locale: ptBR }),
          year,
          monthNum: month,
          count: value.count,
          total: value.total,
          aboveThreshold: value.aboveThreshold,
          aboveThresholdTotal: value.aboveThresholdTotal,
          percentAbove: value.count > 0 ? (value.aboveThreshold / value.count) * 100 : 0,
        });
      });

      return result.sort((a, b) => {
        if (a.year !== b.year) return a.year - b.year;
        return a.monthNum - b.monthNum;
      });
    },
    enabled: !!accountId,
    staleTime: 5 * 60 * 1000,
  });
}
