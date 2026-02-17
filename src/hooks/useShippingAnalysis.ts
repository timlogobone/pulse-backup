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
  avgTicket: number;
  // Profitability fields
  netRevenue: number;
  profitMarginPct: number;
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

interface TicketRange {
  min: number;
  max: number;
  label: string;
  orders: number;
  freeCount: number;
  freePct: number;
  avgShipping: number;
  conversionProxy: number; // free shipping orders tend to convert better
}

export interface FreeShippingSimulation {
  threshold: number;
  currentFreeOrders: number;
  newFreeOrders: number;
  additionalFreeCost: number;
  potentialUpsell: number;
  netImpact: number;
  newFreePct: number;
}

export interface ShippingOpportunity {
  type: "scale" | "optimize" | "alert";
  title: string;
  description: string;
  impact: "alto" | "médio" | "baixo";
  metric: string;
}

export function useShippingAnalysis(startDate: Date, endDate: Date) {
  const { currentAccount } = useApp();

  return useQuery({
    queryKey: ["shipping-analysis", currentAccount?.id, startDate.toISOString(), endDate.toISOString()],
    queryFn: async () => {
      if (!currentAccount?.id) {
        return { byState: [], metrics: null, distribution: [], ticketRanges: [], simulation: [], opportunities: [] };
      }

      // Fetch orders with shipping data and raw_data for state info
      const { data: orders, error } = await supabase
        .from("ecommerce_orders")
        .select("subtotal, shipping, total, is_paid, discount, raw_data")
        .eq("account_id", currentAccount.id)
        .gte("order_date", startDate.toISOString())
        .lte("order_date", endDate.toISOString())
        .eq("is_paid", true);

      if (error) throw error;

      if (!orders || orders.length === 0) {
        return { byState: [], metrics: null, distribution: [], ticketRanges: [], simulation: [], opportunities: [] };
      }

      // Extract state from raw_data
      const ordersWithState = orders.map((order: any) => {
        const rawData = order.raw_data as Record<string, any> | null;
        const state = rawData?.endereco?.uf || rawData?.cliente?.uf || rawData?.address?.state || rawData?.shipping_address?.state || "N/A";
        return {
          subtotal: order.subtotal || 0,
          shipping: order.shipping || 0,
          total: order.total || 0,
          discount: order.discount || 0,
          state: state.toUpperCase(),
        };
      });

      // Calculate metrics by state (with profitability)
      const stateMap = new Map<string, {
        orders: number;
        revenue: number;
        totalShipping: number;
        totalDiscount: number;
        freeShippingCount: number;
      }>();

      ordersWithState.forEach((order) => {
        const existing = stateMap.get(order.state) || {
          orders: 0,
          revenue: 0,
          totalShipping: 0,
          totalDiscount: 0,
          freeShippingCount: 0,
        };
        existing.orders += 1;
        existing.revenue += order.subtotal;
        existing.totalShipping += order.shipping;
        existing.totalDiscount += order.discount;
        if (order.shipping === 0) {
          existing.freeShippingCount += 1;
        }
        stateMap.set(order.state, existing);
      });

      const byState: ShippingByState[] = Array.from(stateMap.entries())
        .map(([state, data]) => {
          const netRevenue = data.revenue - data.totalShipping - data.totalDiscount;
          return {
            state,
            orders: data.orders,
            revenue: data.revenue,
            totalShipping: data.totalShipping,
            avgShipping: data.orders > 0 ? data.totalShipping / data.orders : 0,
            freeShippingCount: data.freeShippingCount,
            freeShippingPct: data.orders > 0 ? (data.freeShippingCount / data.orders) * 100 : 0,
            shippingRevenueRatio: data.revenue > 0 ? (data.totalShipping / data.revenue) * 100 : 0,
            avgTicket: data.orders > 0 ? data.revenue / data.orders : 0,
            netRevenue,
            profitMarginPct: data.revenue > 0 ? (netRevenue / data.revenue) * 100 : 0,
          };
        })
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

      // Ticket ranges vs free shipping analysis
      const ticketBuckets = [
        { min: 0, max: 100, label: "R$ 0-100" },
        { min: 100, max: 200, label: "R$ 100-200" },
        { min: 200, max: 300, label: "R$ 200-300" },
        { min: 300, max: 500, label: "R$ 300-500" },
        { min: 500, max: 1000, label: "R$ 500-1K" },
        { min: 1000, max: Infinity, label: "R$ 1K+" },
      ];

      const ticketRanges: TicketRange[] = ticketBuckets.map((bucket) => {
        const bucketOrders = ordersWithState.filter(
          (o) => o.subtotal >= bucket.min && o.subtotal < bucket.max
        );
        const freeCount = bucketOrders.filter((o) => o.shipping === 0).length;
        return {
          min: bucket.min,
          max: bucket.max,
          label: bucket.label,
          orders: bucketOrders.length,
          freeCount,
          freePct: bucketOrders.length > 0 ? (freeCount / bucketOrders.length) * 100 : 0,
          avgShipping: bucketOrders.length > 0
            ? bucketOrders.reduce((s, o) => s + o.shipping, 0) / bucketOrders.length
            : 0,
          conversionProxy: freeCount, // higher = more free shipping impact
        };
      });

      // Free shipping simulator
      const avgShippingCost = metrics.avgShippingPaid;
      const thresholds = [100, 150, 200, 250, 300, 350, 400, 500];
      const simulation: FreeShippingSimulation[] = thresholds.map((threshold) => {
        const alreadyFree = ordersWithState.filter((o) => o.shipping === 0);
        const newlyFree = paidShippingOrders.filter((o) => o.subtotal >= threshold);
        const belowThreshold = paidShippingOrders.filter((o) => o.subtotal < threshold);
        
        // Cost of absorbing shipping for orders above threshold
        const additionalFreeCost = newlyFree.reduce((s, o) => s + o.shipping, 0);
        
        // Potential upsell: orders just below threshold might increase cart
        const nearThreshold = belowThreshold.filter(
          (o) => o.subtotal >= threshold * 0.7 && o.subtotal < threshold
        );
        const avgGap = nearThreshold.length > 0
          ? nearThreshold.reduce((s, o) => s + (threshold - o.subtotal), 0) / nearThreshold.length
          : 0;
        // Conservative: 15% of near-threshold orders upsell
        const potentialUpsell = nearThreshold.length * 0.15 * avgGap;
        
        const totalFreeOrders = alreadyFree.length + newlyFree.length;
        
        return {
          threshold,
          currentFreeOrders: alreadyFree.length,
          newFreeOrders: newlyFree.length,
          additionalFreeCost,
          potentialUpsell,
          netImpact: potentialUpsell - additionalFreeCost,
          newFreePct: totalOrders > 0 ? (totalFreeOrders / totalOrders) * 100 : 0,
        };
      });

      // Auto-detect opportunities
      const opportunities: ShippingOpportunity[] = [];

      // 1. High shipping ratio states
      const highRatioStates = byState.filter(
        (s) => s.shippingRevenueRatio > 15 && s.orders >= 10
      );
      if (highRatioStates.length > 0) {
        opportunities.push({
          type: "alert",
          title: `Frete acima de 15% da receita em ${highRatioStates.map((s) => s.state).join(", ")}`,
          description: `Esses estados têm frete representando mais de 15% da receita. Considere negociar contratos regionais ou ajustar preços.`,
          impact: "alto",
          metric: `${highRatioStates[0].shippingRevenueRatio.toFixed(1)}%`,
        });
      }

      // 2. Free shipping ticket gap
      if (metrics.avgTicketWithFreeShipping > 0 && metrics.avgTicketWithPaidShipping > 0) {
        const gap = metrics.avgTicketWithFreeShipping - metrics.avgTicketWithPaidShipping;
        if (gap > 50) {
          opportunities.push({
            type: "scale",
            title: `Frete grátis gera ticket ${((gap / metrics.avgTicketWithPaidShipping) * 100).toFixed(0)}% maior`,
            description: `Clientes com frete grátis gastam R$ ${gap.toFixed(0)} a mais. Considere expandir frete grátis com threshold estratégico.`,
            impact: "alto",
            metric: `+R$ ${gap.toFixed(0)}`,
          });
        }
      }

      // 3. Optimal threshold suggestion
      const bestSimulation = simulation.reduce((best, s) =>
        s.netImpact > best.netImpact ? s : best
      , simulation[0]);
      if (bestSimulation && bestSimulation.netImpact > 0) {
        opportunities.push({
          type: "optimize",
          title: `Threshold ideal: frete grátis acima de R$ ${bestSimulation.threshold}`,
          description: `Absorver frete para pedidos acima de R$ ${bestSimulation.threshold} teria impacto líquido positivo de R$ ${bestSimulation.netImpact.toFixed(0)}/período via upsell.`,
          impact: "médio",
          metric: `+R$ ${bestSimulation.netImpact.toFixed(0)}`,
        });
      }

      // 4. States with low free shipping but high volume
      const lowFreeHighVolume = byState.filter(
        (s) => s.freeShippingPct < 20 && s.orders >= 20
      );
      if (lowFreeHighVolume.length > 0) {
        opportunities.push({
          type: "optimize",
          title: `${lowFreeHighVolume.map((s) => s.state).slice(0, 3).join(", ")} com pouco frete grátis`,
          description: `Esses estados de alto volume têm menos de 20% de frete grátis. Testar subsídio pode aumentar conversão.`,
          impact: "médio",
          metric: `<20%`,
        });
      }

      // 5. Negative margin states
      const negativeMarginStates = byState.filter((s) => s.profitMarginPct < 70 && s.orders >= 5);
      if (negativeMarginStates.length > 0) {
        opportunities.push({
          type: "alert",
          title: `Margem apertada em ${negativeMarginStates.map((s) => s.state).slice(0, 3).join(", ")}`,
          description: `Frete + descontos comprimem a margem abaixo de 70% nesses estados.`,
          impact: "alto",
          metric: `${negativeMarginStates[0].profitMarginPct.toFixed(0)}%`,
        });
      }

      return { byState, metrics, distribution, ticketRanges, simulation, opportunities };
    },
    enabled: !!currentAccount?.id,
  });
}
