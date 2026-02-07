import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";

interface CouponSummary {
  coupon: string;
  orders: number;
  revenue: number;
  totalDiscount: number;
  avgDiscount: number;
  avgTicket: number;
  discountPct: number;
}

interface CouponMetrics {
  totalOrders: number;
  ordersWithCoupon: number;
  ordersWithCouponPct: number;
  totalRevenue: number;
  revenueWithCoupon: number;
  revenueWithCouponPct: number;
  totalDiscount: number;
  avgDiscountPerOrder: number;
  avgDiscountPct: number;
  avgTicketWithCoupon: number;
  avgTicketWithoutCoupon: number;
  ticketDifference: number;
  ticketDifferencePct: number;
}

interface DiscountDistribution {
  range: string;
  count: number;
  pct: number;
}

export function useCouponAnalysis(startDate: Date, endDate: Date) {
  const { currentAccount } = useApp();

  return useQuery({
    queryKey: ["coupon-analysis", currentAccount?.id, startDate.toISOString(), endDate.toISOString()],
    queryFn: async () => {
      if (!currentAccount?.id) {
        return { byCoupon: [], metrics: null, distribution: [] };
      }

      // Fetch orders with coupon data
      const { data: orders, error } = await supabase
        .from("ecommerce_orders")
        .select("subtotal, discount, total, is_paid, raw_data")
        .eq("account_id", currentAccount.id)
        .gte("order_date", startDate.toISOString())
        .lte("order_date", endDate.toISOString())
        .eq("is_paid", true);

      if (error) throw error;

      if (!orders || orders.length === 0) {
        return { byCoupon: [], metrics: null, distribution: [] };
      }

      // Extract coupon from raw_data
      const ordersWithCoupon = orders.map((order: any) => {
        const rawData = order.raw_data as Record<string, any> | null;
        const coupon = rawData?.cupom?.cupom || null;
        return {
          subtotal: order.subtotal || 0,
          discount: order.discount || 0,
          total: order.total || 0,
          coupon,
        };
      });

      // Calculate metrics by coupon
      const couponMap = new Map<string, {
        orders: number;
        revenue: number;
        totalDiscount: number;
      }>();

      ordersWithCoupon
        .filter((o) => o.coupon)
        .forEach((order) => {
          const key = order.coupon!;
          const existing = couponMap.get(key) || {
            orders: 0,
            revenue: 0,
            totalDiscount: 0,
          };
          existing.orders += 1;
          existing.revenue += order.subtotal;
          existing.totalDiscount += order.discount;
          couponMap.set(key, existing);
        });

      const byCoupon: CouponSummary[] = Array.from(couponMap.entries())
        .map(([coupon, data]) => ({
          coupon,
          orders: data.orders,
          revenue: data.revenue,
          totalDiscount: data.totalDiscount,
          avgDiscount: data.orders > 0 ? data.totalDiscount / data.orders : 0,
          avgTicket: data.orders > 0 ? data.revenue / data.orders : 0,
          discountPct: data.revenue > 0 ? (data.totalDiscount / (data.revenue + data.totalDiscount)) * 100 : 0,
        }))
        .sort((a, b) => b.orders - a.orders);

      // Global metrics
      const totalOrders = ordersWithCoupon.length;
      const ordersWithCouponCount = ordersWithCoupon.filter((o) => o.coupon).length;
      const ordersWithoutCoupon = ordersWithCoupon.filter((o) => !o.coupon);
      const ordersWithCouponList = ordersWithCoupon.filter((o) => o.coupon);
      
      const totalRevenue = ordersWithCoupon.reduce((sum, o) => sum + o.subtotal, 0);
      const revenueWithCoupon = ordersWithCouponList.reduce((sum, o) => sum + o.subtotal, 0);
      const totalDiscount = ordersWithCoupon.reduce((sum, o) => sum + o.discount, 0);
      
      const avgTicketWithCoupon = ordersWithCouponCount > 0
        ? revenueWithCoupon / ordersWithCouponCount
        : 0;
      const avgTicketWithoutCoupon = ordersWithoutCoupon.length > 0
        ? ordersWithoutCoupon.reduce((sum, o) => sum + o.subtotal, 0) / ordersWithoutCoupon.length
        : 0;

      const metrics: CouponMetrics = {
        totalOrders,
        ordersWithCoupon: ordersWithCouponCount,
        ordersWithCouponPct: totalOrders > 0 ? (ordersWithCouponCount / totalOrders) * 100 : 0,
        totalRevenue,
        revenueWithCoupon,
        revenueWithCouponPct: totalRevenue > 0 ? (revenueWithCoupon / totalRevenue) * 100 : 0,
        totalDiscount,
        avgDiscountPerOrder: ordersWithCouponCount > 0 ? totalDiscount / ordersWithCouponCount : 0,
        avgDiscountPct: (revenueWithCoupon + totalDiscount) > 0 
          ? (totalDiscount / (revenueWithCoupon + totalDiscount)) * 100 
          : 0,
        avgTicketWithCoupon,
        avgTicketWithoutCoupon,
        ticketDifference: avgTicketWithCoupon - avgTicketWithoutCoupon,
        ticketDifferencePct: avgTicketWithoutCoupon > 0 
          ? ((avgTicketWithCoupon - avgTicketWithoutCoupon) / avgTicketWithoutCoupon) * 100 
          : 0,
      };

      // Discount percentage distribution
      const ranges = [
        { min: 0, max: 5, label: "0-5%" },
        { min: 5, max: 10, label: "5-10%" },
        { min: 10, max: 15, label: "10-15%" },
        { min: 15, max: 20, label: "15-20%" },
        { min: 20, max: 30, label: "20-30%" },
        { min: 30, max: Infinity, label: "30%+" },
      ];

      const ordersWithDiscountPct = ordersWithCouponList.map((o) => ({
        ...o,
        discountPct: (o.subtotal + o.discount) > 0 
          ? (o.discount / (o.subtotal + o.discount)) * 100 
          : 0,
      }));

      const distribution: DiscountDistribution[] = ranges.map((range) => {
        const count = ordersWithDiscountPct.filter((o) => {
          return o.discountPct > range.min && o.discountPct <= range.max;
        }).length;
        return {
          range: range.label,
          count,
          pct: ordersWithCouponCount > 0 ? (count / ordersWithCouponCount) * 100 : 0,
        };
      });

      return { byCoupon, metrics, distribution };
    },
    enabled: !!currentAccount?.id,
  });
}
