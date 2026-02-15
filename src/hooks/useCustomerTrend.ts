import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { startOfMonth, subMonths, format, endOfMonth } from "date-fns";
import { getStartOfDayInSaoPaulo, getEndOfDayInSaoPaulo } from "@/lib/timezone";

export interface CustomerTrendPoint {
  month: string;
  label: string;
  newOrders: number;
  returningOrders: number;
  newPct: number;
  returningPct: number;
  newRevenue: number;
  returningRevenue: number;
}

export function useCustomerTrend() {
  const { currentAccount } = useApp();

  return useQuery({
    queryKey: ["customer-trend", currentAccount?.id],
    queryFn: async (): Promise<CustomerTrendPoint[]> => {
      if (!currentAccount?.id) return [];

      const now = new Date();
      const months: CustomerTrendPoint[] = [];

      // Fetch last 6 months
      for (let i = 5; i >= 0; i--) {
        const monthStart = startOfMonth(subMonths(now, i));
        const monthEnd = i === 0 ? now : endOfMonth(monthStart);
        const startStr = getStartOfDayInSaoPaulo(monthStart);
        const endStr = getEndOfDayInSaoPaulo(monthEnd);

        const { data: orders } = await supabase
          .from("ecommerce_orders")
          .select("is_paid, raw_data")
          .eq("account_id", currentAccount.id)
          .eq("is_paid", true)
          .gte("order_date", startStr)
          .lte("order_date", endStr);

        let newOrders = 0;
        let returningOrders = 0;
        let newRevenue = 0;
        let returningRevenue = 0;

        (orders || []).forEach((o: any) => {
          const raw = o.raw_data as any;
          const isNew = raw?.primeira_compra === 1 || raw?.primeira_compra === "1" || raw?.primeira_compra === true;
          if (isNew) {
            newOrders++;
            newRevenue += o.total || 0;
          } else {
            returningOrders++;
            returningRevenue += o.total || 0;
          }
        });

        const total = newOrders + returningOrders;
        months.push({
          month: format(monthStart, "yyyy-MM"),
          label: format(monthStart, "MMM"),
          newOrders,
          returningOrders,
          newPct: total > 0 ? (newOrders / total) * 100 : 0,
          returningPct: total > 0 ? (returningOrders / total) * 100 : 0,
          newRevenue,
          returningRevenue,
        });
      }

      return months;
    },
    enabled: !!currentAccount?.id,
    staleTime: 5 * 60 * 1000,
  });
}
