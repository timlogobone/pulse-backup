import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format } from "date-fns";
import { getStartOfDayInSaoPaulo, getEndOfDayInSaoPaulo } from "@/lib/timezone";
import { extractCouponInfo } from "@/lib/orderDataExtractor";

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

      // 1. Get all paid orders in the period (paginated to overcome 1000-row limit)
      const PAGE_SIZE = 1000;
      let allOrders: { customer_email: string | null; subtotal: number | null; total: number | null; discount: number | null; is_paid: boolean | null; raw_data: any }[] = [];
      let from = 0;
      let hasMore = true;

      while (hasMore) {
        const { data: batch, error: batchError } = await supabase
          .from("ecommerce_orders")
          .select("customer_email, subtotal, total, discount, is_paid, raw_data")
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

      const currentOrders = allOrders;

      // 2. Get ALL customer_rfv_summary with pagination (overcomes 1000-row limit)
      const firstOrderMap = await fetchAllRfvEmails(currentAccount.id);

      // 3. Get total spend from KPI
      const { data: kpiData, error: kpiError } = await supabase
        .from("kpi_daily")
        .select("spend_facebook, spend_google, spend_tiktok")
        .eq("account_id", currentAccount.id)
        .gte("date", kpiStartDate)
        .lte("date", kpiEndDate);

      if (kpiError) throw kpiError;

      const totalSpend = (kpiData || []).reduce((sum, d) => 
        sum + (d.spend_facebook || 0) + (d.spend_google || 0) + (d.spend_tiktok || 0), 0);

      // Determine if each customer is "new" (first_order_date within the period)
      const periodStart = new Date(startDateStr);
      const periodEnd = new Date(endDateStr);

      const newCustomerOrders: typeof currentOrders = [];
      const returningCustomerOrders: typeof currentOrders = [];
      const newCustomerEmails = new Set<string>();

      (currentOrders || []).forEach(order => {
        const email = (order.customer_email || "").toLowerCase().trim();
        const firstOrderDateStr = email ? firstOrderMap.get(email) : undefined;
        
        let isNew = false;
        if (firstOrderDateStr) {
          const firstOrderDate = new Date(firstOrderDateStr);
          // Customer is "new" if their first-ever order falls within the selected period
          isNew = firstOrderDate >= periodStart && firstOrderDate <= periodEnd;
        }
        // If no RFV entry exists, default to RETURNING (safer — RFV may just not be refreshed yet)
        // Only treat as new if we have explicit proof from the RFV table

        if (isNew) {
          newCustomerOrders.push(order);
          if (email) newCustomerEmails.add(email);
        } else {
          returningCustomerOrders.push(order);
        }
      });

      const calcSegment = (orders: typeof currentOrders): CustomerSegment => {
        const revenue = (orders || []).reduce((sum, o) => sum + (o.total || 0), 0);
        const orderCount = (orders || []).length;
        const discountTotal = (orders || []).reduce((sum, o) => sum + (o.discount || 0), 0);
        
        let ordersWithCoupon = 0;
        (orders || []).forEach(order => {
          const couponInfo = extractCouponInfo(order.raw_data);
          if (couponInfo.hasCoupon) ordersWithCoupon++;
        });

        return {
          revenue,
          orders: orderCount,
          avgTicket: orderCount > 0 ? revenue / orderCount : 0,
          discountTotal,
          ordersWithCoupon,
          couponPct: orderCount > 0 ? (ordersWithCoupon / orderCount) * 100 : 0,
        };
      };

      const newCustomers = calcSegment(newCustomerOrders);
      const returningCustomers = calcSegment(returningCustomerOrders);

      const totalRevenue = newCustomers.revenue + returningCustomers.revenue;
      const newCustomersPct = totalRevenue > 0 ? (newCustomers.revenue / totalRevenue) * 100 : 0;
      const returningCustomersPct = totalRevenue > 0 ? (returningCustomers.revenue / totalRevenue) * 100 : 0;

      const totalOrders = newCustomers.orders + returningCustomers.orders;
      const newOrdersPct = totalOrders > 0 ? (newCustomers.orders / totalOrders) * 100 : 0;
      const returningOrdersPct = totalOrders > 0 ? (returningCustomers.orders / totalOrders) * 100 : 0;

      // CAC = Total Spend / Unique New Customers (by distinct email)
      const uniqueNewCount = newCustomerEmails.size;
      const cac = uniqueNewCount > 0 ? totalSpend / uniqueNewCount : 0;

      return {
        newCustomers,
        returningCustomers,
        newCustomersPct,
        returningCustomersPct,
        newOrdersPct,
        returningOrdersPct,
        cac,
        totalSpend,
      };
    },
    enabled: !!currentAccount?.id,
  });
}
