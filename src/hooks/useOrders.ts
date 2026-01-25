import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { startOfDay, endOfDay, subDays, startOfMonth, endOfMonth, subMonths } from "date-fns";

export type PeriodOption = "today" | "yesterday" | "last7days" | "currentMonth" | "lastMonth" | "custom";

export interface DateRange {
  from: Date;
  to: Date;
}

export interface OrdersSummary {
  totalCaptured: number;
  totalPaid: number;
  revenueCaptured: number;
  revenuePaid: number;
}

export interface EcommerceOrder {
  id: string;
  account_id: string;
  external_id: string;
  order_number: string | null;
  order_date: string;
  status: string;
  status_raw: string | null;
  is_paid: boolean;
  total: number;
  subtotal: number;
  shipping: number;
  discount: number;
  customer_name: string | null;
  customer_email: string | null;
  provider: string;
  created_at: string;
}

export function calculateDateRange(period: PeriodOption): DateRange {
  const now = new Date();
  
  switch (period) {
    case "today":
      return { from: startOfDay(now), to: endOfDay(now) };
    case "yesterday":
      const yesterday = subDays(now, 1);
      return { from: startOfDay(yesterday), to: endOfDay(yesterday) };
    case "last7days":
      return { from: startOfDay(subDays(now, 6)), to: endOfDay(now) };
    case "currentMonth":
      return { from: startOfMonth(now), to: endOfDay(now) };
    case "lastMonth":
      const lastMonth = subMonths(now, 1);
      return { from: startOfMonth(lastMonth), to: endOfMonth(lastMonth) };
    case "custom":
    default:
      return { from: startOfDay(now), to: endOfDay(now) };
  }
}

export function useOrders(dateRange: DateRange) {
  const { currentAccount } = useApp();

  const query = useQuery({
    queryKey: ["orders", currentAccount?.id, dateRange.from.toISOString(), dateRange.to.toISOString()],
    queryFn: async () => {
      if (!currentAccount?.id) {
        return { orders: [], summary: { totalCaptured: 0, totalPaid: 0, revenueCaptured: 0, revenuePaid: 0 } };
      }

      const { data, error } = await supabase
        .from("ecommerce_orders")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("order_date", dateRange.from.toISOString())
        .lte("order_date", dateRange.to.toISOString())
        .order("order_date", { ascending: false });

      if (error) throw error;

      const orders = (data || []) as EcommerceOrder[];

      // Calculate summary
      const summary: OrdersSummary = {
        totalCaptured: orders.length,
        totalPaid: orders.filter((o) => o.is_paid).length,
        revenueCaptured: orders.reduce((sum, o) => sum + (o.subtotal || 0), 0),
        revenuePaid: orders.filter((o) => o.is_paid).reduce((sum, o) => sum + (o.subtotal || 0), 0),
      };

      return { orders, summary };
    },
    enabled: !!currentAccount?.id,
  });

  return {
    orders: query.data?.orders || [],
    summary: query.data?.summary || { totalCaptured: 0, totalPaid: 0, revenueCaptured: 0, revenuePaid: 0 },
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
