import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";

export interface ShippingByState {
  state: string;
  orders: number;
  revenue: number;
  totalShipping: number;
  avgShipping: number;
  freeShippingCount: number;
  freeShippingPct: number;
  shippingRevenueRatio: number;
  avgTicket: number;
  netRevenue: number;
  profitMarginPct: number;
  totalDiscount: number;
}

export interface ShippingMetrics {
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

export interface ShippingDistribution {
  range: string;
  count: number;
  pct: number;
}

export interface TicketRange {
  min: number;
  label: string;
  orders: number;
  freeCount: number;
  freePct: number;
  avgShipping: number;
  conversionProxy: number;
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

export interface ShippingDailyPoint {
  day: string;
  orders: number;
  revenue: number;
  totalShipping: number;
  avgShippingPaid: number;
  freeCount: number;
  shippingRatio: number;
}

export interface ShippingOpportunity {
  type: "scale" | "optimize" | "alert";
  title: string;
  description: string;
  impact: "alto" | "médio" | "baixo";
  metric: string;
}

function detectOpportunities(
  metrics: ShippingMetrics,
  byState: ShippingByState[],
  simulation: FreeShippingSimulation[]
): ShippingOpportunity[] {
  const opportunities: ShippingOpportunity[] = [];

  const highRatioStates = byState.filter((s) => s.shippingRevenueRatio > 15 && s.orders >= 10);
  if (highRatioStates.length > 0) {
    opportunities.push({
      type: "alert",
      title: `Frete acima de 15% da receita em ${highRatioStates.map((s) => s.state).join(", ")}`,
      description: `Esses estados têm frete representando mais de 15% da receita. Considere negociar contratos regionais ou ajustar preços.`,
      impact: "alto",
      metric: `${highRatioStates[0].shippingRevenueRatio.toFixed(1)}%`,
    });
  }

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

  if (simulation.length > 0) {
    const bestSimulation = simulation.reduce((best, s) => (s.netImpact > best.netImpact ? s : best), simulation[0]);
    if (bestSimulation && bestSimulation.netImpact > 0) {
      opportunities.push({
        type: "optimize",
        title: `Threshold ideal: frete grátis acima de R$ ${bestSimulation.threshold}`,
        description: `Absorver frete para pedidos acima de R$ ${bestSimulation.threshold} teria impacto líquido positivo de R$ ${bestSimulation.netImpact.toFixed(0)}/período via upsell.`,
        impact: "médio",
        metric: `+R$ ${bestSimulation.netImpact.toFixed(0)}`,
      });
    }
  }

  const lowFreeHighVolume = byState.filter((s) => s.freeShippingPct < 20 && s.orders >= 20);
  if (lowFreeHighVolume.length > 0) {
    opportunities.push({
      type: "optimize",
      title: `${lowFreeHighVolume.map((s) => s.state).slice(0, 3).join(", ")} com pouco frete grátis`,
      description: `Esses estados de alto volume têm menos de 20% de frete grátis. Testar subsídio pode aumentar conversão.`,
      impact: "médio",
      metric: `<20%`,
    });
  }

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

  return opportunities;
}

/** Compute a 0-100 logistics health score */
export function computeHealthScore(metrics: ShippingMetrics, byState: ShippingByState[]): number {
  let score = 100;

  // Frete/receita ratio – ideal < 5%, bad > 15%
  const ratio = metrics.shippingRevenueRatio;
  if (ratio > 15) score -= 30;
  else if (ratio > 10) score -= 15;
  else if (ratio > 5) score -= 5;

  // Free shipping penetration – ideal 30-60%
  const freePct = metrics.freeShippingPct;
  if (freePct < 10) score -= 15;
  else if (freePct < 20) score -= 8;
  else if (freePct > 80) score -= 10;

  // Ticket uplift from free shipping
  if (metrics.avgTicketWithFreeShipping > 0 && metrics.avgTicketWithPaidShipping > 0) {
    const uplift = (metrics.avgTicketWithFreeShipping - metrics.avgTicketWithPaidShipping) / metrics.avgTicketWithPaidShipping;
    if (uplift > 0.3) score += 5; // good sign
    else if (uplift < 0) score -= 10; // free shipping not working
  }

  // States with compressed margins
  const badStates = byState.filter((s) => s.profitMarginPct < 70 && s.orders >= 5);
  score -= Math.min(badStates.length * 5, 20);

  return Math.max(0, Math.min(100, score));
}

export function useShippingAnalysis(startDate: Date, endDate: Date) {
  const { currentAccount } = useApp();

  return useQuery({
    queryKey: ["shipping-analysis", currentAccount?.id, startDate.toISOString(), endDate.toISOString()],
    queryFn: async () => {
      if (!currentAccount?.id) {
        return { byState: [], metrics: null, prevMetrics: null, distribution: [], ticketRanges: [], simulation: [], opportunities: [], dailySeries: [], healthScore: 0 };
      }

      const { data: rawData, error } = await supabase.rpc("get_shipping_analysis", {
        _account_id: currentAccount.id,
        _start_date: startDate.toISOString(),
        _end_date: endDate.toISOString(),
      });

      if (error) throw error;

      const data = rawData as any;

      if (!data || !data.metrics || data.metrics.totalOrders === 0) {
        return { byState: [], metrics: null, prevMetrics: null, distribution: [], ticketRanges: [], simulation: [], opportunities: [], dailySeries: [], healthScore: 0 };
      }

      const metrics = data.metrics as ShippingMetrics;
      const prevMetrics = (data.prevMetrics || null) as ShippingMetrics | null;
      const byState = (data.byState || []) as ShippingByState[];
      const distribution = (data.distribution || []) as ShippingDistribution[];
      const ticketRanges = (data.ticketRanges || []) as TicketRange[];
      const simulation = (data.simulation || []) as FreeShippingSimulation[];
      const dailySeries = (data.dailySeries || []) as ShippingDailyPoint[];
      const opportunities = detectOpportunities(metrics, byState, simulation);
      const healthScore = computeHealthScore(metrics, byState);

      return { byState, metrics, prevMetrics, distribution, ticketRanges, simulation, opportunities, dailySeries, healthScore };
    },
    enabled: !!currentAccount?.id,
  });
}
