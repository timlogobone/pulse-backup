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

export function useShippingAnalysis(startDate: Date, endDate: Date) {
  const { currentAccount } = useApp();

  return useQuery({
    queryKey: ["shipping-analysis", currentAccount?.id, startDate.toISOString(), endDate.toISOString()],
    queryFn: async () => {
      if (!currentAccount?.id) {
        return { byState: [], metrics: null, distribution: [], ticketRanges: [], simulation: [], opportunities: [] };
      }

      const { data: rawData, error } = await supabase.rpc("get_shipping_analysis", {
        _account_id: currentAccount.id,
        _start_date: startDate.toISOString(),
        _end_date: endDate.toISOString(),
      });

      if (error) throw error;

      const data = rawData as any;

      if (!data || !data.metrics || data.metrics.totalOrders === 0) {
        return { byState: [], metrics: null, distribution: [], ticketRanges: [], simulation: [], opportunities: [] };
      }

      const metrics = data.metrics as ShippingMetrics;
      const byState = (data.byState || []) as ShippingByState[];
      const distribution = (data.distribution || []) as ShippingDistribution[];
      const ticketRanges = (data.ticketRanges || []) as TicketRange[];
      const simulation = (data.simulation || []) as FreeShippingSimulation[];
      const opportunities = detectOpportunities(metrics, byState, simulation);

      return { byState, metrics, distribution, ticketRanges, simulation, opportunities };
    },
    enabled: !!currentAccount?.id,
  });
}
