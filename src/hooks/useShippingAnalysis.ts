import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";

interface ShippingByState {
  state: string;
  orders: number;
  revenue: number;
  totalShipping: number;
  avgShipping: number;
  freeShippingCount: number;
  freeShippingPct: number;
  shippingRevenueRatio: number;
}

interface ShippingMetrics {
  totalOrders: number;
  totalRevenue: number;
  totalShipping: number;
  avgShipping: number;
  avgShippingPaid: number;
  freeShippingCount: number;
  freeShippingPct: number;
  shippingRevenueRatio: number;
  avgTicketWithFreeShipping: number;
  avgTicketWithPaidShipping: number;
}

interface ShippingDistribution {
  range: string;
  count: number;
  pct: number;
}

export function useShippingAnalysis(startDate: Date, endDate: Date) {
  const { currentAccount } = useApp();

  return useQuery({
    queryKey: ["shipping-analysis", currentAccount?.id, startDate.toISOString(), endDate.toISOString()],
    queryFn: async () => {
      if (!currentAccount?.id) {
        return { byState: [], metrics: null, distribution: [] };
      }

      // Fetch orders with shipping data and raw_data for state info
      const { data: orders, error } = await supabase
        .from("ecommerce_orders")
        .select("subtotal, shipping, total, is_paid, raw_data")
        .eq("account_id", currentAccount.id)
        .gte("order_date", startDate.toISOString())
        .lte("order_date", endDate.toISOString())
        .eq("is_paid", true);

      if (error) throw error;

      if (!orders || orders.length === 0) {
        return { byState: [], metrics: null, distribution: [] };
      }

      // Extract state from raw_data
      const ordersWithState = orders.map((order: any) => {
        const rawData = order.raw_data as Record<string, any> | null;
        const state = rawData?.endereco?.uf || rawData?.shipping_address?.state || "N/A";
        return {
          subtotal: order.subtotal || 0,
          shipping: order.shipping || 0,
          total: order.total || 0,
          state: state.toUpperCase(),
        };
      });

      // Calculate metrics by state
      const stateMap = new Map<string, {
        orders: number;
        revenue: number;
        totalShipping: number;
        freeShippingCount: number;
      }>();

      ordersWithState.forEach((order) => {
        const existing = stateMap.get(order.state) || {
          orders: 0,
          revenue: 0,
          totalShipping: 0,
          freeShippingCount: 0,
        };
        existing.orders += 1;
        existing.revenue += order.subtotal;
        existing.totalShipping += order.shipping;
        if (order.shipping === 0) {
          existing.freeShippingCount += 1;
        }
        stateMap.set(order.state, existing);
      });

      const byState: ShippingByState[] = Array.from(stateMap.entries())
        .map(([state, data]) => ({
          state,
          orders: data.orders,
          revenue: data.revenue,
          totalShipping: data.totalShipping,
          avgShipping: data.orders > 0 ? data.totalShipping / data.orders : 0,
          freeShippingCount: data.freeShippingCount,
          freeShippingPct: data.orders > 0 ? (data.freeShippingCount / data.orders) * 100 : 0,
          shippingRevenueRatio: data.revenue > 0 ? (data.totalShipping / data.revenue) * 100 : 0,
        }))
        .filter((s) => s.state !== "N/A")
        .sort((a, b) => b.orders - a.orders);

      // Global metrics
      const totalOrders = ordersWithState.length;
      const totalRevenue = ordersWithState.reduce((sum, o) => sum + o.subtotal, 0);
      const totalShipping = ordersWithState.reduce((sum, o) => sum + o.shipping, 0);
      const freeShippingOrders = ordersWithState.filter((o) => o.shipping === 0);
      const paidShippingOrders = ordersWithState.filter((o) => o.shipping > 0);

      const metrics: ShippingMetrics = {
        totalOrders,
        totalRevenue,
        totalShipping,
        avgShipping: totalOrders > 0 ? totalShipping / totalOrders : 0,
        avgShippingPaid: paidShippingOrders.length > 0 
          ? paidShippingOrders.reduce((sum, o) => sum + o.shipping, 0) / paidShippingOrders.length 
          : 0,
        freeShippingCount: freeShippingOrders.length,
        freeShippingPct: totalOrders > 0 ? (freeShippingOrders.length / totalOrders) * 100 : 0,
        shippingRevenueRatio: totalRevenue > 0 ? (totalShipping / totalRevenue) * 100 : 0,
        avgTicketWithFreeShipping: freeShippingOrders.length > 0
          ? freeShippingOrders.reduce((sum, o) => sum + o.subtotal, 0) / freeShippingOrders.length
          : 0,
        avgTicketWithPaidShipping: paidShippingOrders.length > 0
          ? paidShippingOrders.reduce((sum, o) => sum + o.subtotal, 0) / paidShippingOrders.length
          : 0,
      };

      // Shipping cost distribution
      const ranges = [
        { min: 0, max: 0, label: "Grátis" },
        { min: 0.01, max: 15, label: "R$ 1-15" },
        { min: 15, max: 25, label: "R$ 15-25" },
        { min: 25, max: 40, label: "R$ 25-40" },
        { min: 40, max: 60, label: "R$ 40-60" },
        { min: 60, max: Infinity, label: "R$ 60+" },
      ];

      const distribution: ShippingDistribution[] = ranges.map((range) => {
        const count = ordersWithState.filter((o) => {
          if (range.label === "Grátis") return o.shipping === 0;
          return o.shipping > range.min && o.shipping <= range.max;
        }).length;
        return {
          range: range.label,
          count,
          pct: totalOrders > 0 ? (count / totalOrders) * 100 : 0,
        };
      });

      return { byState, metrics, distribution };
    },
    enabled: !!currentAccount?.id,
  });
}
