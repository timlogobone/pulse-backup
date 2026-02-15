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

export function useCustomerAnalysis(startDate: Date, endDate: Date) {
  const { currentAccount } = useApp();
  
  const startDateStr = getStartOfDayInSaoPaulo(startDate);
  const endDateStr = getEndOfDayInSaoPaulo(endDate);
  const kpiStartDate = format(startDate, "yyyy-MM-dd");
  const kpiEndDate = format(endDate, "yyyy-MM-dd");

  return useQuery({
    queryKey: ["customer-analysis", currentAccount?.id, startDateStr, endDateStr],
    queryFn: async (): Promise<CustomerAnalysisData> => {
      const empty: CustomerAnalysisData = {
        newCustomers: { revenue: 0, orders: 0, avgTicket: 0, discountTotal: 0, ordersWithCoupon: 0, couponPct: 0 },
        returningCustomers: { revenue: 0, orders: 0, avgTicket: 0, discountTotal: 0, ordersWithCoupon: 0, couponPct: 0 },
        newCustomersPct: 0, returningCustomersPct: 0,
        newOrdersPct: 0, returningOrdersPct: 0,
        cac: 0, totalSpend: 0,
      };
      if (!currentAccount?.id) return empty;

      // 1. Fetch paid orders in period — light fields only (NO raw_data)
      const PAGE_SIZE = 1000;
      let allOrders: { customer_email: string | null; total: number | null; discount: number | null }[] = [];
      let from = 0;
      let hasMore = true;

      while (hasMore) {
        const { data: batch, error } = await supabase
          .from("ecommerce_orders")
          .select("customer_email, total, discount")
          .eq("account_id", currentAccount.id)
          .eq("is_paid", true)
          .gte("order_date", startDateStr)
          .lte("order_date", endDateStr)
          .range(from, from + PAGE_SIZE - 1);

        if (error) throw error;
        allOrders = allOrders.concat(batch || []);
        hasMore = (batch?.length || 0) === PAGE_SIZE;
        from += PAGE_SIZE;
      }

      // 2. Get unique emails from period orders
      const uniqueEmails = new Set<string>();
      for (const o of allOrders) {
        const email = (o.customer_email || "").toLowerCase().trim();
        if (email) uniqueEmails.add(email);
      }
      const emailArray = Array.from(uniqueEmails);

      // 3. Fetch RFV data ONLY for period customers + KPI data in parallel
      // Batch emails in groups of 200 for .in() queries
      const BATCH_SIZE = 200;
      const rfvMap = new Map<string, string>(); // email -> first_order_date

      const rfvPromises: Promise<void>[] = [];
      for (let i = 0; i < emailArray.length; i += BATCH_SIZE) {
        const batch = emailArray.slice(i, i + BATCH_SIZE);
        const p = (async () => {
          const { data, error } = await supabase
            .from("customer_rfv_summary")
            .select("customer_email, first_order_date")
            .eq("account_id", currentAccount.id)
            .in("customer_email", batch);
          if (error) throw error;
          (data || []).forEach(r => {
            if (r.customer_email) {
              rfvMap.set(r.customer_email.toLowerCase().trim(), r.first_order_date);
            }
          });
        })();
        rfvPromises.push(p);
      }

      const kpiPromise = supabase
        .from("kpi_daily")
        .select("spend_facebook, spend_google, spend_tiktok, orders_with_coupon, orders_paid")
        .eq("account_id", currentAccount.id)
        .gte("date", kpiStartDate)
        .lte("date", kpiEndDate);

      const [, kpiResult] = await Promise.all([
        Promise.all(rfvPromises),
        kpiPromise,
      ]);

      if (kpiResult.error) throw kpiResult.error;
      const kpiData = kpiResult.data || [];

      const totalSpend = kpiData.reduce((sum, d) =>
        sum + (d.spend_facebook || 0) + (d.spend_google || 0) + (d.spend_tiktok || 0), 0);

      const totalOrdersWithCoupon = kpiData.reduce((sum, d) => sum + (d.orders_with_coupon || 0), 0);
      const totalOrdersPaid = kpiData.reduce((sum, d) => sum + (d.orders_paid || 0), 0);
      const overallCouponRate = totalOrdersPaid > 0 ? totalOrdersWithCoupon / totalOrdersPaid : 0;

      // 4. Classify orders — customer is "new" ONLY if first_order_date is within the period
      const periodStart = new Date(startDateStr);
      const periodEnd = new Date(endDateStr);

      let newRevenue = 0, newOrders = 0, newDiscount = 0;
      let retRevenue = 0, retOrders = 0, retDiscount = 0;
      const newCustomerEmails = new Set<string>();

      for (const order of allOrders) {
        const email = (order.customer_email || "").toLowerCase().trim();
        const firstDateStr = email ? rfvMap.get(email) : undefined;

        let isNew = false;
        if (firstDateStr) {
          const firstDate = new Date(firstDateStr);
          isNew = firstDate >= periodStart && firstDate <= periodEnd;
        }
        // No RFV entry → default to returning (safer)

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

      const newCouponOrders = Math.round(newOrders * overallCouponRate);
      const retCouponOrders = Math.round(retOrders * overallCouponRate);

      const seg = (rev: number, ord: number, disc: number, coup: number): CustomerSegment => ({
        revenue: rev, orders: ord,
        avgTicket: ord > 0 ? rev / ord : 0,
        discountTotal: disc,
        ordersWithCoupon: coup,
        couponPct: ord > 0 ? (coup / ord) * 100 : 0,
      });

      const newCustomers = seg(newRevenue, newOrders, newDiscount, newCouponOrders);
      const returningCustomers = seg(retRevenue, retOrders, retDiscount, retCouponOrders);

      const totalRevenue = newRevenue + retRevenue;
      const totalOrders = newOrders + retOrders;

      return {
        newCustomers,
        returningCustomers,
        newCustomersPct: totalRevenue > 0 ? (newRevenue / totalRevenue) * 100 : 0,
        returningCustomersPct: totalRevenue > 0 ? (retRevenue / totalRevenue) * 100 : 0,
        newOrdersPct: totalOrders > 0 ? (newOrders / totalOrders) * 100 : 0,
        returningOrdersPct: totalOrders > 0 ? (retOrders / totalOrders) * 100 : 0,
        cac: newCustomerEmails.size > 0 ? totalSpend / newCustomerEmails.size : 0,
        totalSpend,
      };
    },
    enabled: !!currentAccount?.id,
  });
}
