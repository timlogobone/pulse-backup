import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format, subMonths, getDaysInMonth } from "date-fns";

export interface MetricWithDelta {
  value: number;
  previousValue: number;
  delta: number;
  deltaType: "positive" | "negative" | "neutral";
}

export interface OverviewMetrics {
  // Linha 1 - Receita e Valores
  revenueCaptured: MetricWithDelta;
  revenueApproved: MetricWithDelta;
  grossOrderValue: MetricWithDelta;
  shippingValue: MetricWithDelta;
  totalSpend: MetricWithDelta;
  freeShippingOrders: MetricWithDelta;
  
  // Linha 2 - Pedidos e Performance
  ordersCaptured: MetricWithDelta;
  ordersInvoiced: MetricWithDelta;
  conversionRate: MetricWithDelta;
  roasInvoiced: MetricWithDelta;
  avgTicketCaptured: MetricWithDelta;
  cps: MetricWithDelta;
  
  // Linha 3 - Taxas e Custos
  approvalRate: MetricWithDelta;
  avgTicketApproved: MetricWithDelta;
  sessions: MetricWithDelta;
  cpa: MetricWithDelta;
  googleAdsSpend: MetricWithDelta;
  metaAdsSpend: MetricWithDelta;
  
  // Linha 4 - Extras
  totalDiscount: MetricWithDelta;
  freeShippingPct: MetricWithDelta;
  netRevenue: MetricWithDelta;
  margin: MetricWithDelta;
  addToCartRate: MetricWithDelta;
  checkoutRate: MetricWithDelta;
}

function calcMetric(current: number, previous: number): MetricWithDelta {
  const delta = previous > 0 ? ((current - previous) / previous) * 100 : 0;
  return {
    value: current,
    previousValue: previous,
    delta,
    deltaType: delta > 0 ? "positive" : delta < 0 ? "negative" : "neutral",
  };
}

export function useOverviewMetrics(year: number, month: number) {
  const { currentAccount } = useApp();
  
  const today = new Date();
  const currentDay = today.getFullYear() === year && today.getMonth() + 1 === month
    ? today.getDate()
    : getDaysInMonth(new Date(year, month - 1));

  const daysInMonth = getDaysInMonth(new Date(year, month - 1));
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(currentDay).padStart(2, "0")}`;

  // Previous month same range
  const prevMonthDate = subMonths(new Date(year, month - 1, 1), 1);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth() + 1;
  const prevDaysInMonth = getDaysInMonth(prevMonthDate);
  const prevCurrentDay = Math.min(currentDay, prevDaysInMonth);
  const prevStartDate = `${prevYear}-${String(prevMonth).padStart(2, "0")}-01`;
  const prevEndDate = `${prevYear}-${String(prevMonth).padStart(2, "0")}-${String(prevCurrentDay).padStart(2, "0")}`;

  return useQuery({
    queryKey: ["overview-metrics", currentAccount?.id, year, month, currentDay],
    queryFn: async (): Promise<OverviewMetrics | null> => {
      if (!currentAccount?.id) return null;

      // Current month KPI data
      const { data: currentKpi, error: kpiError } = await supabase
        .from("kpi_daily")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate)
        .lte("date", endDate);

      if (kpiError) throw kpiError;

      // Previous month KPI data
      const { data: prevKpi, error: prevKpiError } = await supabase
        .from("kpi_daily")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("date", prevStartDate)
        .lte("date", prevEndDate);

      if (prevKpiError) throw prevKpiError;

      // Current month orders
      const { data: currentOrders, error: ordersError } = await supabase
        .from("ecommerce_orders")
        .select("subtotal, total, shipping, discount, is_paid")
        .eq("account_id", currentAccount.id)
        .gte("order_date", `${startDate}T00:00:00`)
        .lte("order_date", `${endDate}T23:59:59`);

      if (ordersError) throw ordersError;

      // Previous month orders
      const { data: prevOrders, error: prevOrdersError } = await supabase
        .from("ecommerce_orders")
        .select("subtotal, total, shipping, discount, is_paid")
        .eq("account_id", currentAccount.id)
        .gte("order_date", `${prevStartDate}T00:00:00`)
        .lte("order_date", `${prevEndDate}T23:59:59`);

      if (prevOrdersError) throw prevOrdersError;

      // Aggregate KPI data
      const sumKpi = (data: typeof currentKpi, field: string) =>
        (data || []).reduce((sum, d) => sum + ((d as any)[field] || 0), 0);

      // Current month aggregates
      const cRevenueCaptured = sumKpi(currentKpi, "revenue_captured");
      const cRevenueApproved = sumKpi(currentKpi, "revenue");
      const cSpend = sumKpi(currentKpi, "spend_facebook") + sumKpi(currentKpi, "spend_google") + sumKpi(currentKpi, "spend_tiktok");
      const cGoogleSpend = sumKpi(currentKpi, "spend_google");
      const cMetaSpend = sumKpi(currentKpi, "spend_facebook");
      const cSessions = sumKpi(currentKpi, "sessions");
      const cOrdersCaptured = sumKpi(currentKpi, "orders_captured");
      const cOrdersPaid = sumKpi(currentKpi, "orders_paid");
      const cAddToCart = sumKpi(currentKpi, "add_to_cart");
      const cInitiateCheckout = sumKpi(currentKpi, "initiate_checkout");
      const cViewPage = sumKpi(currentKpi, "view_page");

      // Previous month aggregates
      const pRevenueCaptured = sumKpi(prevKpi, "revenue_captured");
      const pRevenueApproved = sumKpi(prevKpi, "revenue");
      const pSpend = sumKpi(prevKpi, "spend_facebook") + sumKpi(prevKpi, "spend_google") + sumKpi(prevKpi, "spend_tiktok");
      const pGoogleSpend = sumKpi(prevKpi, "spend_google");
      const pMetaSpend = sumKpi(prevKpi, "spend_facebook");
      const pSessions = sumKpi(prevKpi, "sessions");
      const pOrdersCaptured = sumKpi(prevKpi, "orders_captured");
      const pOrdersPaid = sumKpi(prevKpi, "orders_paid");
      const pAddToCart = sumKpi(prevKpi, "add_to_cart");
      const pInitiateCheckout = sumKpi(prevKpi, "initiate_checkout");
      const pViewPage = sumKpi(prevKpi, "view_page");

      // Orders aggregates
      const cOrdersAll = currentOrders || [];
      const cOrdersPaidArr = cOrdersAll.filter(o => o.is_paid);
      const cShipping = cOrdersAll.reduce((sum, o) => sum + (o.shipping || 0), 0);
      const cSubtotal = cOrdersAll.reduce((sum, o) => sum + (o.subtotal || 0), 0);
      const cDiscount = cOrdersAll.reduce((sum, o) => sum + (o.discount || 0), 0);
      const cFreeShipping = cOrdersAll.filter(o => (o.shipping || 0) === 0).length;

      const pOrdersAll = prevOrders || [];
      const pOrdersPaidArr = pOrdersAll.filter(o => o.is_paid);
      const pShipping = pOrdersAll.reduce((sum, o) => sum + (o.shipping || 0), 0);
      const pSubtotal = pOrdersAll.reduce((sum, o) => sum + (o.subtotal || 0), 0);
      const pDiscount = pOrdersAll.reduce((sum, o) => sum + (o.discount || 0), 0);
      const pFreeShipping = pOrdersAll.filter(o => (o.shipping || 0) === 0).length;

      // Calculate derived metrics
      const cConvRate = cSessions > 0 ? (cOrdersPaid / cSessions) * 100 : 0;
      const pConvRate = pSessions > 0 ? (pOrdersPaid / pSessions) * 100 : 0;

      const cRoas = cSpend > 0 ? cRevenueApproved / cSpend : 0;
      const pRoas = pSpend > 0 ? pRevenueApproved / pSpend : 0;

      const cApprovalRate = cOrdersCaptured > 0 ? (cOrdersPaid / cOrdersCaptured) * 100 : 0;
      const pApprovalRate = pOrdersCaptured > 0 ? (pOrdersPaid / pOrdersCaptured) * 100 : 0;

      const cAvgTicketCaptured = cOrdersCaptured > 0 ? cRevenueCaptured / cOrdersCaptured : 0;
      const pAvgTicketCaptured = pOrdersCaptured > 0 ? pRevenueCaptured / pOrdersCaptured : 0;

      const cAvgTicketApproved = cOrdersPaid > 0 ? cRevenueApproved / cOrdersPaid : 0;
      const pAvgTicketApproved = pOrdersPaid > 0 ? pRevenueApproved / pOrdersPaid : 0;

      const cCps = cSessions > 0 ? cSpend / cSessions : 0;
      const pCps = pSessions > 0 ? pSpend / pSessions : 0;

      const cCpa = cOrdersPaid > 0 ? cSpend / cOrdersPaid : 0;
      const pCpa = pOrdersPaid > 0 ? pSpend / pOrdersPaid : 0;

      const cFreeShippingPct = cOrdersAll.length > 0 ? (cFreeShipping / cOrdersAll.length) * 100 : 0;
      const pFreeShippingPct = pOrdersAll.length > 0 ? (pFreeShipping / pOrdersAll.length) * 100 : 0;

      const cNetRevenue = cSubtotal - cDiscount;
      const pNetRevenue = pSubtotal - pDiscount;

      const cMargin = cRevenueCaptured > 0 ? ((cRevenueCaptured - cSpend) / cRevenueCaptured) * 100 : 0;
      const pMargin = pRevenueCaptured > 0 ? ((pRevenueCaptured - pSpend) / pRevenueCaptured) * 100 : 0;

      const cAddToCartRate = cViewPage > 0 ? (cAddToCart / cViewPage) * 100 : 0;
      const pAddToCartRate = pViewPage > 0 ? (pAddToCart / pViewPage) * 100 : 0;

      const cCheckoutRate = cAddToCart > 0 ? (cInitiateCheckout / cAddToCart) * 100 : 0;
      const pCheckoutRate = pAddToCart > 0 ? (pInitiateCheckout / pAddToCart) * 100 : 0;

      return {
        revenueCaptured: calcMetric(cRevenueCaptured, pRevenueCaptured),
        revenueApproved: calcMetric(cRevenueApproved, pRevenueApproved),
        grossOrderValue: calcMetric(cSubtotal, pSubtotal),
        shippingValue: calcMetric(cShipping, pShipping),
        totalSpend: calcMetric(cSpend, pSpend),
        freeShippingOrders: calcMetric(cFreeShipping, pFreeShipping),
        
        ordersCaptured: calcMetric(cOrdersCaptured, pOrdersCaptured),
        ordersInvoiced: calcMetric(cOrdersPaid, pOrdersPaid),
        conversionRate: calcMetric(cConvRate, pConvRate),
        roasInvoiced: calcMetric(cRoas, pRoas),
        avgTicketCaptured: calcMetric(cAvgTicketCaptured, pAvgTicketCaptured),
        cps: calcMetric(cCps, pCps),
        
        approvalRate: calcMetric(cApprovalRate, pApprovalRate),
        avgTicketApproved: calcMetric(cAvgTicketApproved, pAvgTicketApproved),
        sessions: calcMetric(cSessions, pSessions),
        cpa: calcMetric(cCpa, pCpa),
        googleAdsSpend: calcMetric(cGoogleSpend, pGoogleSpend),
        metaAdsSpend: calcMetric(cMetaSpend, pMetaSpend),
        
        totalDiscount: calcMetric(cDiscount, pDiscount),
        freeShippingPct: calcMetric(cFreeShippingPct, pFreeShippingPct),
        netRevenue: calcMetric(cNetRevenue, pNetRevenue),
        margin: calcMetric(cMargin, pMargin),
        addToCartRate: calcMetric(cAddToCartRate, pAddToCartRate),
        checkoutRate: calcMetric(cCheckoutRate, pCheckoutRate),
      };
    },
    enabled: !!currentAccount?.id,
  });
}
