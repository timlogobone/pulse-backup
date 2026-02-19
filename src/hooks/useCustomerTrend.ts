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

      // 1. Fetch all paid orders from last 6 months (light fields only)
      const sixMonthsAgo = startOfMonth(subMonths(now, 5));
      const startStr = getStartOfDayInSaoPaulo(sixMonthsAgo);
      const endStr = getEndOfDayInSaoPaulo(now);

      const PAGE_SIZE = 1000;
      let allOrders: { customer_email: string | null; total: number | null; order_date: string }[] = [];
      let from = 0;
      let hasMore = true;

      while (hasMore) {
        const { data: batch } = await supabase
          .from("ecommerce_orders")
          .select("customer_email, total, order_date")
          .eq("account_id", currentAccount.id)
          .eq("is_paid", true)
          .gte("order_date", startStr)
          .lte("order_date", endStr)
          .range(from, from + PAGE_SIZE - 1);

        allOrders = allOrders.concat(batch || []);
        hasMore = (batch?.length || 0) === PAGE_SIZE;
        from += PAGE_SIZE;
      }

      // 2. Get unique emails and fetch first_order_date from RFV
      const uniqueEmails = new Set<string>();
      for (const o of allOrders) {
        const email = (o.customer_email || "").toLowerCase().trim();
        if (email) uniqueEmails.add(email);
      }

      const emailArray = Array.from(uniqueEmails);
      const rfvMap = new Map<string, string>(); // email -> first_order_date

      const BATCH_SIZE = 200;
      const rfvPromises: Promise<void>[] = [];
      for (let i = 0; i < emailArray.length; i += BATCH_SIZE) {
        const batch = emailArray.slice(i, i + BATCH_SIZE);
        rfvPromises.push(
          (async () => {
            const { data } = await supabase
              .from("customer_rfv_summary")
              .select("customer_email, first_order_date")
              .eq("account_id", currentAccount.id)
              .in("customer_email", batch);
            (data || []).forEach(r => {
              if (r.customer_email) {
                rfvMap.set(r.customer_email.toLowerCase().trim(), r.first_order_date);
              }
            });
          })()
        );
      }
      await Promise.all(rfvPromises);

      // 3. Build monthly trend data
      const months: CustomerTrendPoint[] = [];

      for (let i = 5; i >= 0; i--) {
        const monthStart = startOfMonth(subMonths(now, i));
        const monthEnd = i === 0 ? now : endOfMonth(monthStart);

        let newOrders = 0;
        let returningOrders = 0;
        let newRevenue = 0;
        let returningRevenue = 0;

        for (const order of allOrders) {
          const orderDate = new Date(order.order_date);
          if (orderDate < monthStart || orderDate > monthEnd) continue;

          const email = (order.customer_email || "").toLowerCase().trim();
          const firstDateStr = email ? rfvMap.get(email) : undefined;

          let isNew = false;
          if (firstDateStr) {
            const firstDate = new Date(firstDateStr);
            isNew = firstDate >= monthStart && firstDate <= monthEnd;
          }

          if (isNew) {
            newOrders++;
            newRevenue += order.total || 0;
          } else {
            returningOrders++;
            returningRevenue += order.total || 0;
          }
        }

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
