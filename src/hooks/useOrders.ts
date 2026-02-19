import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { startOfDay, endOfDay, subDays, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { fetchAllRows } from "@/lib/fetchAllRows";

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
  totalShipping: number;
  totalFees: number;
  freeShippingCount: number;
  totalDiscount: number;
  discountPct: number;
  ordersWithCoupon: number;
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
  coupon: string | null;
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

export type StatusFilter = "all" | "paid" | "pending" | "cancelled";

export interface OrdersFilters {
  dateRange: DateRange;
  search: string;
  status: StatusFilter;
  page: number;
  pageSize: number;
}

export function useOrders(filters: OrdersFilters) {
  const { currentAccount } = useApp();
  const { dateRange, search, status, page, pageSize } = filters;

  const query = useQuery({
    queryKey: ["orders", currentAccount?.id, dateRange.from.toISOString(), dateRange.to.toISOString(), search, status, page, pageSize],
    queryFn: async () => {
      if (!currentAccount?.id) {
        return { orders: [], summary: { totalCaptured: 0, totalPaid: 0, revenueCaptured: 0, revenuePaid: 0, totalShipping: 0, totalFees: 0, freeShippingCount: 0, totalDiscount: 0, discountPct: 0, ordersWithCoupon: 0 }, totalCount: 0 };
      }

      // Build query for filtered orders
      let query = supabase
        .from("ecommerce_orders")
        .select("id, account_id, external_id, order_number, order_date, status, status_raw, is_paid, total, subtotal, shipping, discount, customer_name, customer_email, provider, created_at, raw_data", { count: "exact" })
        .eq("account_id", currentAccount.id)
        .gte("order_date", dateRange.from.toISOString())
        .lte("order_date", dateRange.to.toISOString());

      // Apply search filter
      if (search.trim()) {
        const searchTerm = `%${search.trim()}%`;
        query = query.or(`order_number.ilike.${searchTerm},customer_name.ilike.${searchTerm},customer_email.ilike.${searchTerm},external_id.ilike.${searchTerm}`);
      }

      // Apply status filter
      if (status === "paid") {
        query = query.eq("is_paid", true);
      } else if (status === "pending") {
        query = query.eq("is_paid", false).not("status", "ilike", "%cancel%");
      } else if (status === "cancelled") {
        query = query.ilike("status", "%cancel%");
      }

      // Apply pagination
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      const { data, error, count } = await query
        .order("order_date", { ascending: false })
        .range(from, to);

      if (error) throw error;

      // Map orders and extract coupon from raw_data
      const orders: EcommerceOrder[] = (data || []).map((order: any) => {
        const rawData = order.raw_data as Record<string, any> | null;
        const coupon = rawData?.cupom?.cupom || null;
        return {
          id: order.id,
          account_id: order.account_id,
          external_id: order.external_id,
          order_number: order.order_number,
          order_date: order.order_date,
          status: order.status,
          status_raw: order.status_raw,
          is_paid: order.is_paid,
          total: order.total,
          subtotal: order.subtotal,
          shipping: order.shipping,
          discount: order.discount,
          customer_name: order.customer_name,
          customer_email: order.customer_email,
          provider: order.provider,
          created_at: order.created_at,
          coupon,
        };
      });
      const totalCount = count || 0;

      // Fetch summary without pagination limit for totals
      const summaryFilters = (q: any) => {
        let query = q
          .eq("account_id", currentAccount.id)
          .gte("order_date", dateRange.from.toISOString())
          .lte("order_date", dateRange.to.toISOString());

        if (search.trim()) {
          const searchTerm = `%${search.trim()}%`;
          query = query.or(`order_number.ilike.${searchTerm},customer_name.ilike.${searchTerm},customer_email.ilike.${searchTerm},external_id.ilike.${searchTerm}`);
        }

        if (status === "paid") {
          query = query.eq("is_paid", true);
        } else if (status === "pending") {
          query = query.eq("is_paid", false).not("status", "ilike", "%cancel%");
        } else if (status === "cancelled") {
          query = query.ilike("status", "%cancel%");
        }

        return query;
      };

      const allOrders = await fetchAllRows(
        "ecommerce_orders",
        "subtotal, is_paid, status, shipping, total, discount, raw_data",
        summaryFilters
      );

      const ordersWithCoupon = allOrders.filter((o: any) => {
        const rawData = o.raw_data as Record<string, any> | null;
        return rawData?.cupom?.cupom;
      }).length;
      const revenueCaptured = allOrders.reduce((sum: number, o: any) => sum + (o.subtotal || 0), 0);
      const totalDiscount = allOrders.reduce((sum: number, o: any) => sum + (o.discount || 0), 0);
      const discountPct = revenueCaptured > 0 ? (totalDiscount / revenueCaptured) * 100 : 0;

      const summary: OrdersSummary = {
        totalCaptured: allOrders.length,
        totalPaid: allOrders.filter((o: any) => o.is_paid).length,
        revenueCaptured,
        revenuePaid: allOrders.filter((o: any) => o.is_paid).reduce((sum: number, o: any) => sum + (o.subtotal || 0), 0),
        totalShipping: allOrders.reduce((sum: number, o: any) => sum + (o.shipping || 0), 0),
        totalFees: allOrders.reduce((sum: number, o: any) => {
          const fee = (o.total || 0) - (o.subtotal || 0) - (o.shipping || 0);
          return sum + (fee > 0 ? fee : 0);
        }, 0),
        freeShippingCount: allOrders.filter((o: any) => (o.shipping || 0) === 0).length,
        totalDiscount,
        discountPct,
        ordersWithCoupon,
      };

      return { orders, summary, totalCount };
    },
    enabled: !!currentAccount?.id,
  });

  return {
    orders: query.data?.orders || [],
    summary: query.data?.summary || { totalCaptured: 0, totalPaid: 0, revenueCaptured: 0, revenuePaid: 0, totalShipping: 0, totalFees: 0, freeShippingCount: 0, totalDiscount: 0, discountPct: 0, ordersWithCoupon: 0 },
    totalCount: query.data?.totalCount || 0,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
