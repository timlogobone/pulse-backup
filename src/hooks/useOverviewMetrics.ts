import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { subMonths, getDaysInMonth } from "date-fns";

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
  grossProfit: MetricWithDelta;
  totalSpend: MetricWithDelta;
  metaAdsSpend: MetricWithDelta;
  freeShippingOrders: MetricWithDelta;
  
  // Linha 2 - Pedidos e Performance
  ordersCaptured: MetricWithDelta;
  ordersInvoiced: MetricWithDelta;
  roasCaptured: MetricWithDelta;
  roasInvoiced: MetricWithDelta;
  sessionsPaid: MetricWithDelta;
  freeShippingPct: MetricWithDelta;
  
  // Linha 3 - Taxas
  approvalRateOrders: MetricWithDelta;
  avgTicketCaptured: MetricWithDelta;
  conversionRate: MetricWithDelta;
  sessions: MetricWithDelta;
  cps: MetricWithDelta;
  ltv12m: MetricWithDelta;
  
  // Linha 4 - Produtos e Custos
  approvalRateRevenue: MetricWithDelta;
  avgTicketApproved: MetricWithDelta;
  cpa: MetricWithDelta;
  productsPerOrder: MetricWithDelta;
  avgProductPrice: MetricWithDelta;
  ordersWithCoupon: MetricWithDelta;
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

      // Current month orders with raw_data for products
      const { data: currentOrders, error: ordersError } = await supabase
        .from("ecommerce_orders")
        .select("subtotal, total, shipping, discount, is_paid, raw_data")
        .eq("account_id", currentAccount.id)
        .gte("order_date", `${startDate}T00:00:00`)
        .lte("order_date", `${endDate}T23:59:59`);

      if (ordersError) throw ordersError;

      // Previous month orders
      const { data: prevOrders, error: prevOrdersError } = await supabase
        .from("ecommerce_orders")
        .select("subtotal, total, shipping, discount, is_paid, raw_data")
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
      const cMetaSpend = sumKpi(currentKpi, "spend_facebook");
      const cSessions = sumKpi(currentKpi, "sessions");
      const cSessionsFb = sumKpi(currentKpi, "sessions_facebook");
      const cSessionsGoogle = sumKpi(currentKpi, "sessions_google");
      const cSessionsTiktok = sumKpi(currentKpi, "sessions_tiktok");
      const cOrdersCaptured = sumKpi(currentKpi, "orders_captured");
      const cOrdersPaid = sumKpi(currentKpi, "orders_paid");

      // Previous month aggregates
      const pRevenueCaptured = sumKpi(prevKpi, "revenue_captured");
      const pRevenueApproved = sumKpi(prevKpi, "revenue");
      const pSpend = sumKpi(prevKpi, "spend_facebook") + sumKpi(prevKpi, "spend_google") + sumKpi(prevKpi, "spend_tiktok");
      const pMetaSpend = sumKpi(prevKpi, "spend_facebook");
      const pSessions = sumKpi(prevKpi, "sessions");
      const pSessionsFb = sumKpi(prevKpi, "sessions_facebook");
      const pSessionsGoogle = sumKpi(prevKpi, "sessions_google");
      const pSessionsTiktok = sumKpi(prevKpi, "sessions_tiktok");
      const pOrdersCaptured = sumKpi(prevKpi, "orders_captured");
      const pOrdersPaid = sumKpi(prevKpi, "orders_paid");

      // Orders aggregates - current
      const cOrdersAll = currentOrders || [];
      const cOrdersPaidArr = cOrdersAll.filter(o => o.is_paid);
      const cShipping = cOrdersAll.reduce((sum, o) => sum + (o.shipping || 0), 0);
      const cSubtotal = cOrdersAll.reduce((sum, o) => sum + (o.subtotal || 0), 0);
      const cFreeShipping = cOrdersAll.filter(o => (o.shipping || 0) === 0).length;

      // Count products and coupons
      let cTotalProducts = 0;
      let cOrdersWithCoupon = 0;
      cOrdersPaidArr.forEach(order => {
        const rawData = order.raw_data as any;
        const products = rawData?.produtos || rawData?.items || [];
        products.forEach((p: any) => {
          cTotalProducts += p.quantidade || p.quantity || 1;
        });
        const couponCode = rawData?.cupom?.codigo || rawData?.coupon?.code || rawData?.coupon_code;
        if (couponCode) cOrdersWithCoupon++;
      });

      // Orders aggregates - previous
      const pOrdersAll = prevOrders || [];
      const pOrdersPaidArr = pOrdersAll.filter(o => o.is_paid);
      const pShipping = pOrdersAll.reduce((sum, o) => sum + (o.shipping || 0), 0);
      const pSubtotal = pOrdersAll.reduce((sum, o) => sum + (o.subtotal || 0), 0);
      const pFreeShipping = pOrdersAll.filter(o => (o.shipping || 0) === 0).length;

      let pTotalProducts = 0;
      let pOrdersWithCoupon = 0;
      pOrdersPaidArr.forEach(order => {
        const rawData = order.raw_data as any;
        const products = rawData?.produtos || rawData?.items || [];
        products.forEach((p: any) => {
          pTotalProducts += p.quantidade || p.quantity || 1;
        });
        const couponCode = rawData?.cupom?.codigo || rawData?.coupon?.code || rawData?.coupon_code;
        if (couponCode) pOrdersWithCoupon++;
      });

      // Calculate derived metrics
      // Gross Profit = Subtotal (produtos) - não inclui frete
      const cGrossProfit = cSubtotal - cShipping;
      const pGrossProfit = pSubtotal - pShipping;

      // Sessions paid (from ads)
      const cSessionsPaid = cSessionsFb + cSessionsGoogle + cSessionsTiktok;
      const pSessionsPaid = pSessionsFb + pSessionsGoogle + pSessionsTiktok;

      // ROAS
      const cRoasCaptured = cSpend > 0 ? cRevenueCaptured / cSpend : 0;
      const pRoasCaptured = pSpend > 0 ? pRevenueCaptured / pSpend : 0;
      const cRoasInvoiced = cSpend > 0 ? cRevenueApproved / cSpend : 0;
      const pRoasInvoiced = pSpend > 0 ? pRevenueApproved / pSpend : 0;

      // Approval rates
      const cApprovalRateOrders = cOrdersCaptured > 0 ? (cOrdersPaid / cOrdersCaptured) * 100 : 0;
      const pApprovalRateOrders = pOrdersCaptured > 0 ? (pOrdersPaid / pOrdersCaptured) * 100 : 0;
      const cApprovalRateRevenue = cRevenueCaptured > 0 ? (cRevenueApproved / cRevenueCaptured) * 100 : 0;
      const pApprovalRateRevenue = pRevenueCaptured > 0 ? (pRevenueApproved / pRevenueCaptured) * 100 : 0;

      // Tickets
      const cAvgTicketCaptured = cOrdersCaptured > 0 ? cRevenueCaptured / cOrdersCaptured : 0;
      const pAvgTicketCaptured = pOrdersCaptured > 0 ? pRevenueCaptured / pOrdersCaptured : 0;
      const cAvgTicketApproved = cOrdersPaid > 0 ? cRevenueApproved / cOrdersPaid : 0;
      const pAvgTicketApproved = pOrdersPaid > 0 ? pRevenueApproved / pOrdersPaid : 0;

      // Conversion and CPS
      const cConvRate = cSessions > 0 ? (cOrdersPaid / cSessions) * 100 : 0;
      const pConvRate = pSessions > 0 ? (pOrdersPaid / pSessions) * 100 : 0;
      const cCps = cSessions > 0 ? cSpend / cSessions : 0;
      const pCps = pSessions > 0 ? pSpend / pSessions : 0;

      // CPA
      const cCpa = cOrdersPaid > 0 ? cSpend / cOrdersPaid : 0;
      const pCpa = pOrdersPaid > 0 ? pSpend / pOrdersPaid : 0;

      // Free shipping percentage
      const cFreeShippingPct = cOrdersAll.length > 0 ? (cFreeShipping / cOrdersAll.length) * 100 : 0;
      const pFreeShippingPct = pOrdersAll.length > 0 ? (pFreeShipping / pOrdersAll.length) * 100 : 0;

      // Products per order
      const cProductsPerOrder = cOrdersPaidArr.length > 0 ? cTotalProducts / cOrdersPaidArr.length : 0;
      const pProductsPerOrder = pOrdersPaidArr.length > 0 ? pTotalProducts / pOrdersPaidArr.length : 0;

      // Avg product price
      const cAvgProductPrice = cTotalProducts > 0 ? cSubtotal / cTotalProducts : 0;
      const pAvgProductPrice = pTotalProducts > 0 ? pSubtotal / pTotalProducts : 0;

      // LTV 12 months - simplified as avg ticket * 1.2 (placeholder)
      const cLtv12m = cAvgTicketApproved * 1.2;
      const pLtv12m = pAvgTicketApproved * 1.2;

      return {
        // Linha 1
        revenueCaptured: calcMetric(cRevenueCaptured, pRevenueCaptured),
        revenueApproved: calcMetric(cRevenueApproved, pRevenueApproved),
        grossProfit: calcMetric(cGrossProfit, pGrossProfit),
        totalSpend: calcMetric(cSpend, pSpend),
        metaAdsSpend: calcMetric(cMetaSpend, pMetaSpend),
        freeShippingOrders: calcMetric(cFreeShipping, pFreeShipping),
        
        // Linha 2
        ordersCaptured: calcMetric(cOrdersCaptured, pOrdersCaptured),
        ordersInvoiced: calcMetric(cOrdersPaid, pOrdersPaid),
        roasCaptured: calcMetric(cRoasCaptured, pRoasCaptured),
        roasInvoiced: calcMetric(cRoasInvoiced, pRoasInvoiced),
        sessionsPaid: calcMetric(cSessionsPaid, pSessionsPaid),
        freeShippingPct: calcMetric(cFreeShippingPct, pFreeShippingPct),
        
        // Linha 3
        approvalRateOrders: calcMetric(cApprovalRateOrders, pApprovalRateOrders),
        avgTicketCaptured: calcMetric(cAvgTicketCaptured, pAvgTicketCaptured),
        conversionRate: calcMetric(cConvRate, pConvRate),
        sessions: calcMetric(cSessions, pSessions),
        cps: calcMetric(cCps, pCps),
        ltv12m: calcMetric(cLtv12m, pLtv12m),
        
        // Linha 4
        approvalRateRevenue: calcMetric(cApprovalRateRevenue, pApprovalRateRevenue),
        avgTicketApproved: calcMetric(cAvgTicketApproved, pAvgTicketApproved),
        cpa: calcMetric(cCpa, pCpa),
        productsPerOrder: calcMetric(cProductsPerOrder, pProductsPerOrder),
        avgProductPrice: calcMetric(cAvgProductPrice, pAvgProductPrice),
        ordersWithCoupon: calcMetric(cOrdersWithCoupon, pOrdersWithCoupon),
      };
    },
    enabled: !!currentAccount?.id,
  });
}
