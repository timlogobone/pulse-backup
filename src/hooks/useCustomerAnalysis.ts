import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format } from "date-fns";
import { getStartOfDayInSaoPaulo, getEndOfDayInSaoPaulo } from "@/lib/timezone";

export interface CustomerSegment {
  revenue: number;
  orders: number;
  avgTicket: number;
  discountTotal: number;
  ordersWithCoupon: number;
  couponPct: number;
}

export interface CustomerAnalysisData {
  newCustomers: CustomerSegment;
  returningCustomers: CustomerSegment;
  newCustomersPct: number;
  returningCustomersPct: number;
  newOrdersPct: number;
  returningOrdersPct: number;
  cac: number;
  totalSpend: number;
}

/**
 * Paginated fetch for customer_rfv_summary to overcome the 1000-row limit
 */
async function fetchAllRfvEmails(accountId: string): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const PAGE_SIZE = 1000;
  let from = 0;
  let hasMore = true;

  while (hasMore) {
    const { data, error } = await supabase
      .from("customer_rfv_summary")
      .select("customer_email, first_order_date")
      .eq("account_id", accountId)
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw error;

    (data || []).forEach(r => {
      if (r.customer_email) {
        map.set(r.customer_email.toLowerCase().trim(), r.first_order_date);
      }
    });

    hasMore = (data?.length || 0) === PAGE_SIZE;
    from += PAGE_SIZE;
  }

  return map;
}

export function useCustomerAnalysis(startDate: Date, endDate: Date) {
  const { currentAccount } = useApp();
  
  const startDateStr = getStartOfDayInSaoPaulo(startDate);
  const endDateStr = getEndOfDayInSaoPaulo(endDate);
  const kpiStartDate = format(startDate, "yyyy-MM-dd");
  const kpiEndDate = format(endDate, "yyyy-MM-dd");

  return useQuery({
    queryKey: ["customer-analysis", currentAccount?.id, startDateStr, endDateStr],
    queryFn: async (): Promise<CustomerAnalysisData> => {
      if (!currentAccount?.id) {
        return {
          newCustomers: { revenue: 0, orders: 0, avgTicket: 0, discountTotal: 0, ordersWithCoupon: 0, couponPct: 0 },
          returningCustomers: { revenue: 0, orders: 0, avgTicket: 0, discountTotal: 0, ordersWithCoupon: 0, couponPct: 0 },
          newCustomersPct: 0,
          returningCustomersPct: 0,
          newOrdersPct: 0,
          returningOrdersPct: 0,
          cac: 0,
          totalSpend: 0,
        };
      }

      // 1. Get paid orders in period — light fields only (NO raw_data to avoid timeouts)
      const PAGE_SIZE = 1000;
      let allOrders: { customer_email: string | null; total: number | null; discount: number | null }[] = [];
      let from = 0;
      let hasMore = true;

      while (hasMore) {
        const { data: batch, error: batchError } = await supabase
          .from("ecommerce_orders")
          .select("customer_email, total, discount")
          .eq("account_id", currentAccount.id)
          .eq("is_paid", true)
          .gte("order_date", startDateStr)
          .lte("order_date", endDateStr)
          .range(from, from + PAGE_SIZE - 1);

        if (batchError) throw batchError;
        allOrders = allOrders.concat(batch || []);
        hasMore = (batch?.length || 0) === PAGE_SIZE;
        from += PAGE_SIZE;
      }

      // 2. Fetch RFV emails + KPI data in parallel
      const [firstOrderMap, kpiResult] = await Promise.all([
        fetchAllRfvEmails(currentAccount.id),
        supabase
          .from("kpi_daily")
          .select("spend_facebook, spend_google, spend_tiktok, orders_with_coupon, orders_paid")
          .eq("account_id", currentAccount.id)
          .gte("date", kpiStartDate)
          .lte("date", kpiEndDate),
      ]);

      if (kpiResult.error) throw kpiResult.error;
      const kpiData = kpiResult.data || [];

      const totalSpend = kpiData.reduce((sum, d) => 
        sum + (d.spend_facebook || 0) + (d.spend_google || 0) + (d.spend_tiktok || 0), 0);
      
      // Coupon stats from kpi_daily (avoids querying raw_data)
      const totalOrdersWithCoupon = kpiData.reduce((sum, d) => sum + (d.orders_with_coupon || 0), 0);
      const totalOrdersPaid = kpiData.reduce((sum, d) => sum + (d.orders_paid || 0), 0);
      const overallCouponRate = totalOrdersPaid > 0 ? totalOrdersWithCoupon / totalOrdersPaid : 0;

      // Classify orders as new vs returning
      const periodStart = new Date(startDateStr);
      const periodEnd = new Date(endDateStr);

      let newRevenue = 0, newOrders = 0, newDiscount = 0;
      let retRevenue = 0, retOrders = 0, retDiscount = 0;
      const newCustomerEmails = new Set<string>();

      for (const order of allOrders) {
        const email = (order.customer_email || "").toLowerCase().trim();
        const firstOrderDateStr = email ? firstOrderMap.get(email) : undefined;
        
        let isNew = false;
        if (firstOrderDateStr) {
          const firstOrderDate = new Date(firstOrderDateStr);
          isNew = firstOrderDate >= periodStart && firstOrderDate <= periodEnd;
        }

        if (isNew) {
          newRevenue += order.total || 0;
          newOrders++;
          newDiscount += order.discount || 0;
          if (email) newCustomerEmails.add(email);
        } else {
          retRevenue += order.total || 0;
          retOrders++;
          retDiscount += order.discount || 0;
        }
      }

      // Estimate per-segment coupon usage proportionally from kpi_daily totals
      const newCouponOrders = Math.round(newOrders * overallCouponRate);
      const retCouponOrders = Math.round(retOrders * overallCouponRate);

      const buildSegment = (revenue: number, orders: number, discount: number, couponOrders: number): CustomerSegment => ({
        revenue,
        orders,
        avgTicket: orders > 0 ? revenue / orders : 0,
        discountTotal: discount,
        ordersWithCoupon: couponOrders,
        couponPct: orders > 0 ? (couponOrders / orders) * 100 : 0,
      });

      const newCustomers = buildSegment(newRevenue, newOrders, newDiscount, newCouponOrders);
      const returningCustomers = buildSegment(retRevenue, retOrders, retDiscount, retCouponOrders);

      const totalRevenue = newRevenue + retRevenue;
      const totalOrders = newOrders + retOrders;

      const uniqueNewCount = newCustomerEmails.size;

      return {
        newCustomers,
        returningCustomers,
        newCustomersPct: totalRevenue > 0 ? (newRevenue / totalRevenue) * 100 : 0,
        returningCustomersPct: totalRevenue > 0 ? (retRevenue / totalRevenue) * 100 : 0,
        newOrdersPct: totalOrders > 0 ? (newOrders / totalOrders) * 100 : 0,
        returningOrdersPct: totalOrders > 0 ? (retOrders / totalOrders) * 100 : 0,
        cac: uniqueNewCount > 0 ? totalSpend / uniqueNewCount : 0,
        totalSpend,
      };
    },
    enabled: !!currentAccount?.id,
  });
}
