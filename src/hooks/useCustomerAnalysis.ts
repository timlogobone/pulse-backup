import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { getDaysInMonth } from "date-fns";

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
  cac: number; // Cost of acquisition (spend / new customers)
  totalSpend: number;
}

export function useCustomerAnalysis(year: number, month: number) {
  const { currentAccount } = useApp();
  
  const today = new Date();
  const currentDay = today.getFullYear() === year && today.getMonth() + 1 === month
    ? today.getDate()
    : getDaysInMonth(new Date(year, month - 1));

  const startDate = `${year}-${String(month).padStart(2, "0")}-01T00:00:00`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(currentDay).padStart(2, "0")}T23:59:59`;
  const beforeStartDate = `${year}-${String(month).padStart(2, "0")}-01T00:00:00`;
  const kpiStartDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const kpiEndDate = `${year}-${String(month).padStart(2, "0")}-${String(currentDay).padStart(2, "0")}`;

  return useQuery({
    queryKey: ["customer-analysis", currentAccount?.id, year, month, currentDay],
    queryFn: async (): Promise<CustomerAnalysisData> => {
      if (!currentAccount?.id) {
        return {
          newCustomers: { revenue: 0, orders: 0, avgTicket: 0, discountTotal: 0, ordersWithCoupon: 0, couponPct: 0 },
          returningCustomers: { revenue: 0, orders: 0, avgTicket: 0, discountTotal: 0, ordersWithCoupon: 0, couponPct: 0 },
          newCustomersPct: 0,
          returningCustomersPct: 0,
          cac: 0,
          totalSpend: 0,
        };
      }

      // Get all orders in the current period with raw_data
      const { data: currentOrders, error: currentError } = await supabase
        .from("ecommerce_orders")
        .select("customer_email, subtotal, discount, is_paid, raw_data")
        .eq("account_id", currentAccount.id)
        .gte("order_date", startDate)
        .lte("order_date", endDate);

      if (currentError) throw currentError;

      // Get historical customers (before this period)
      const { data: historicalOrders, error: historicalError } = await supabase
        .from("ecommerce_orders")
        .select("customer_email")
        .eq("account_id", currentAccount.id)
        .lt("order_date", beforeStartDate);

      if (historicalError) throw historicalError;

      // Get total spend from KPI
      const { data: kpiData, error: kpiError } = await supabase
        .from("kpi_daily")
        .select("spend_facebook, spend_google, spend_tiktok")
        .eq("account_id", currentAccount.id)
        .gte("date", kpiStartDate)
        .lte("date", kpiEndDate);

      if (kpiError) throw kpiError;

      const totalSpend = (kpiData || []).reduce((sum, d) => 
        sum + (d.spend_facebook || 0) + (d.spend_google || 0) + (d.spend_tiktok || 0), 0);

      // Build set of returning customer emails
      const returningEmails = new Set(
        (historicalOrders || [])
          .map(o => o.customer_email?.toLowerCase())
          .filter(Boolean)
      );

      // Segment current orders
      const newCustomerOrders: typeof currentOrders = [];
      const returningCustomerOrders: typeof currentOrders = [];

      (currentOrders || []).forEach(order => {
        const email = order.customer_email?.toLowerCase();
        if (email && returningEmails.has(email)) {
          returningCustomerOrders.push(order);
        } else {
          newCustomerOrders.push(order);
        }
      });

      const calcSegment = (orders: typeof currentOrders): CustomerSegment => {
        const paidOrders = (orders || []).filter(o => o.is_paid);
        const revenue = paidOrders.reduce((sum, o) => sum + (o.subtotal || 0), 0);
        const orderCount = paidOrders.length;
        const discountTotal = paidOrders.reduce((sum, o) => sum + (o.discount || 0), 0);
        
        // Count orders with coupon
        let ordersWithCoupon = 0;
        paidOrders.forEach(order => {
          const rawData = order.raw_data as any;
          const couponCode = rawData?.cupom?.codigo || rawData?.coupon?.code || rawData?.coupon_code;
          if (couponCode) ordersWithCoupon++;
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

      // CAC = Total Spend / New Customers (unique)
      const uniqueNewCustomers = new Set(
        newCustomerOrders
          ?.filter(o => o.is_paid)
          .map(o => o.customer_email?.toLowerCase())
          .filter(Boolean)
      ).size;
      const cac = uniqueNewCustomers > 0 ? totalSpend / uniqueNewCustomers : 0;

      return {
        newCustomers,
        returningCustomers,
        newCustomersPct,
        returningCustomersPct,
        cac,
        totalSpend,
      };
    },
    enabled: !!currentAccount?.id,
  });
}
