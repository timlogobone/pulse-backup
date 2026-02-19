import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { subMonths, startOfMonth, endOfMonth } from "date-fns";
import { breakpointsToRanges, DEFAULT_BREAKPOINTS } from "@/lib/ticketRanges";
import { fetchAllRows } from "@/lib/fetchAllRows";

export interface OrdersByValueRange {
  range: string;
  minValue: number;
  maxValue: number | null;
  count: number;
  total: number;
  percentOfTotal: number;
}

export function useOrdersByValueRange(breakpoints: number[] = DEFAULT_BREAKPOINTS) {
  const { currentAccount } = useApp();
  const accountId = currentAccount?.id;

  return useQuery({
    queryKey: ["orders-by-value-range", accountId, breakpoints],
    queryFn: async (): Promise<OrdersByValueRange[]> => {
      if (!accountId) return [];

      const today = new Date();
      const startDate = startOfMonth(subMonths(today, 11));
      const endDate = endOfMonth(today);

      const data = await fetchAllRows(
        "ecommerce_orders",
        "total, is_paid",
        (q: any) => q.eq("account_id", accountId).gte("order_date", startDate.toISOString()).lte("order_date", endDate.toISOString()).eq("is_paid", true)
      );

      if (data.length === 0) return [];

      const ranges = breakpointsToRanges(breakpoints);
      const totalOrders = data.length;

      return ranges.map(({ label, min, max }) => {
        const ordersInRange = data.filter((order) => {
          const v = Number(order.total) || 0;
          return max === Infinity ? v >= min : v >= min && v < max;
        });

        const count = ordersInRange.length;
        const total = ordersInRange.reduce((sum, o) => sum + (Number(o.total) || 0), 0);

        return {
          range: `R$ ${label}`,
          minValue: min,
          maxValue: max === Infinity ? null : max,
          count,
          total,
          percentOfTotal: totalOrders > 0 ? (count / totalOrders) * 100 : 0,
        };
      });
    },
    enabled: !!accountId,
    staleTime: 5 * 60 * 1000,
  });
}
