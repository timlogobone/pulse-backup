import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { subMonths, format, startOfMonth } from "date-fns";

// Hook separado para cálculo de LTV 12 meses
function useLTV12Months(accountId: string | undefined) {
  return useQuery({
    queryKey: ["ltv-12-months", accountId],
    queryFn: async () => {
      if (!accountId) return { ltv: 0, uniqueCustomers: 0, totalRevenue: 0 };

      const today = new Date();
      const twelveMonthsAgo = subMonths(today, 12);
      const startDate = format(startOfMonth(twelveMonthsAgo), "yyyy-MM-dd");
      const endDate = format(today, "yyyy-MM-dd");

      // Buscar todos os pedidos pagos dos últimos 12 meses
      const { data: orders, error } = await supabase
        .from("ecommerce_orders")
        .select("customer_email, total, subtotal, is_paid")
        .eq("account_id", accountId)
        .eq("is_paid", true)
        .gte("order_date", `${startDate}T00:00:00`)
        .lte("order_date", `${endDate}T23:59:59`);

      if (error || !orders || orders.length === 0) {
        return { ltv: 0, uniqueCustomers: 0, totalRevenue: 0 };
      }

      // Agrupar por cliente e calcular receita total
      const customerRevenue = new Map<string, number>();
      let totalRevenue = 0;

      orders.forEach((order) => {
        const email = order.customer_email?.toLowerCase().trim();
        if (!email) return;
        
        const revenue = order.total || order.subtotal || 0;
        totalRevenue += revenue;
        customerRevenue.set(email, (customerRevenue.get(email) || 0) + revenue);
      });

      const uniqueCustomers = customerRevenue.size;
      const ltv = uniqueCustomers > 0 ? totalRevenue / uniqueCustomers : 0;

      return { ltv, uniqueCustomers, totalRevenue };
    },
    enabled: !!accountId,
    staleTime: 1000 * 60 * 5, // Cache por 5 minutos
  });
}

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
  conversionRateCaptured: MetricWithDelta;
  roasInvoiced: MetricWithDelta;
  googleAdsSpend: MetricWithDelta;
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

export function useOverviewMetrics(
  startDate: Date,
  endDate: Date,
  compStartDate: Date,
  compEndDate: Date,
  comparisonLabel: string
) {
  const { currentAccount } = useApp();
  
  const startStr = format(startDate, "yyyy-MM-dd");
  const endStr = format(endDate, "yyyy-MM-dd");
  const prevStartStr = format(compStartDate, "yyyy-MM-dd");
  const prevEndStr = format(compEndDate, "yyyy-MM-dd");

  // Hook separado para LTV 12 meses
  const { data: ltvData } = useLTV12Months(currentAccount?.id);

  return useQuery({
    queryKey: ["overview-metrics", currentAccount?.id, startStr, endStr, prevStartStr, prevEndStr, ltvData?.ltv],
    queryFn: async (): Promise<OverviewMetrics | null> => {
      if (!currentAccount?.id) return null;

      // Current period KPI data
      const { data: currentKpi, error: kpiError } = await supabase
        .from("kpi_daily")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("date", startStr)
        .lte("date", endStr);

      if (kpiError) throw kpiError;

      // Comparison period KPI data
      const { data: prevKpi, error: prevKpiError } = await supabase
        .from("kpi_daily")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("date", prevStartStr)
        .lte("date", prevEndStr);

      if (prevKpiError) throw prevKpiError;

      // Current period orders with raw_data for products
      const { data: currentOrders, error: ordersError } = await supabase
        .from("ecommerce_orders")
        .select("subtotal, total, shipping, discount, is_paid, raw_data")
        .eq("account_id", currentAccount.id)
        .gte("order_date", `${startStr}T00:00:00`)
        .lte("order_date", `${endStr}T23:59:59`);

      if (ordersError) throw ordersError;

      // Comparison period orders
      const { data: prevOrders, error: prevOrdersError } = await supabase
        .from("ecommerce_orders")
        .select("subtotal, total, shipping, discount, is_paid, raw_data")
        .eq("account_id", currentAccount.id)
        .gte("order_date", `${prevStartStr}T00:00:00`)
        .lte("order_date", `${prevEndStr}T23:59:59`);

      if (prevOrdersError) throw prevOrdersError;

      // Aggregate KPI data
      const sumKpi = (data: typeof currentKpi, field: string) =>
        (data || []).reduce((sum, d) => sum + ((d as any)[field] || 0), 0);

      // Current period aggregates from KPI
      const cSpend = sumKpi(currentKpi, "spend_facebook") + sumKpi(currentKpi, "spend_google") + sumKpi(currentKpi, "spend_tiktok");
      const cMetaSpend = sumKpi(currentKpi, "spend_facebook");
      const cGoogleSpend = sumKpi(currentKpi, "spend_google");
      const cSessions = sumKpi(currentKpi, "sessions");
      const cOrdersCaptured = sumKpi(currentKpi, "orders_captured");
      const cOrdersPaid = sumKpi(currentKpi, "orders_paid");

      // Comparison period aggregates from KPI
      const pSpend = sumKpi(prevKpi, "spend_facebook") + sumKpi(prevKpi, "spend_google") + sumKpi(prevKpi, "spend_tiktok");
      const pMetaSpend = sumKpi(prevKpi, "spend_facebook");
      const pGoogleSpend = sumKpi(prevKpi, "spend_google");
      const pSessions = sumKpi(prevKpi, "sessions");
      const pOrdersCaptured = sumKpi(prevKpi, "orders_captured");
      const pOrdersPaid = sumKpi(prevKpi, "orders_paid");

      // Orders aggregates - current
      const cOrdersAll = currentOrders || [];
      const cOrdersPaidArr = cOrdersAll.filter(o => o.is_paid);
      const cFreeShipping = cOrdersAll.filter(o => (o.shipping || 0) === 0).length;

      // Check if ecommerce_orders has data for this period (fallback to kpi_daily if empty)
      const hasOrdersData = cOrdersAll.length > 0;

      // Receita Captada - fallback to kpi_daily if no orders (historical imported data)
      const cRevenueCaptured = hasOrdersData
        ? cOrdersAll.reduce((sum, o) => sum + (o.total || 0), 0)
        : sumKpi(currentKpi, "revenue_products_captured") || sumKpi(currentKpi, "revenue_captured") || 0;

      // Vendas Aprovadas - fallback to kpi_daily if no orders
      const cRevenueApproved = hasOrdersData
        ? cOrdersPaidArr.reduce((sum, o) => sum + (o.total || 0), 0)
        : sumKpi(currentKpi, "revenue_products") || sumKpi(currentKpi, "revenue") || 0;

      // Lucro Ilíquido (Subtotal paid) - fallback to revenue_products
      const cSubtotalPaid = hasOrdersData
        ? cOrdersPaidArr.reduce((sum, o) => sum + (o.subtotal || 0), 0)
        : sumKpi(currentKpi, "revenue_products") || 0;

      // Count products - only available from ecommerce_orders (shows 0 for historical imports)
      let cTotalProducts = 0;
      let cProductValueSum = 0;
      let cOrdersWithCoupon = 0;
      
      if (hasOrdersData) {
        cOrdersPaidArr.forEach(order => {
          const rawData = order.raw_data as any;
          const products = rawData?.produtos || rawData?.items || [];
          products.forEach((p: any) => {
            const qty = Number(p.qtd) || Number(p.quantidade) || Number(p.quantity) || 1;
            const valor = Number(p.valor) || Number(p.preco) || Number(p.price) || 0;
            cTotalProducts += qty;
            cProductValueSum += valor * qty;
          });
          const couponCode = rawData?.cupom?.cupom || rawData?.cupom?.codigo || rawData?.coupon?.code;
          if (couponCode) cOrdersWithCoupon++;
        });
      }

      // Orders aggregates - previous period
      const pOrdersAll = prevOrders || [];
      const pOrdersPaidArr = pOrdersAll.filter(o => o.is_paid);
      const pFreeShipping = pOrdersAll.filter(o => (o.shipping || 0) === 0).length;

      // Check if comparison period has orders data
      const hasCompOrdersData = pOrdersAll.length > 0;

      // Previous period revenue - with fallback to kpi_daily
      const pRevenueCaptured = hasCompOrdersData
        ? pOrdersAll.reduce((sum, o) => sum + (o.total || 0), 0)
        : sumKpi(prevKpi, "revenue_products_captured") || sumKpi(prevKpi, "revenue_captured") || 0;

      const pRevenueApproved = hasCompOrdersData
        ? pOrdersPaidArr.reduce((sum, o) => sum + (o.total || 0), 0)
        : sumKpi(prevKpi, "revenue_products") || sumKpi(prevKpi, "revenue") || 0;

      const pSubtotalPaid = hasCompOrdersData
        ? pOrdersPaidArr.reduce((sum, o) => sum + (o.subtotal || 0), 0)
        : sumKpi(prevKpi, "revenue_products") || 0;

      // Previous period products - only available from ecommerce_orders
      let pTotalProducts = 0;
      let pProductValueSum = 0;
      let pOrdersWithCoupon = 0;
      
      if (hasCompOrdersData) {
        pOrdersPaidArr.forEach(order => {
          const rawData = order.raw_data as any;
          const products = rawData?.produtos || rawData?.items || [];
          products.forEach((p: any) => {
            const qty = Number(p.qtd) || Number(p.quantidade) || Number(p.quantity) || 1;
            const valor = Number(p.valor) || Number(p.preco) || Number(p.price) || 0;
            pTotalProducts += qty;
            pProductValueSum += valor * qty;
          });
          const couponCode = rawData?.cupom?.cupom || rawData?.cupom?.codigo || rawData?.coupon?.code;
          if (couponCode) pOrdersWithCoupon++;
        });
      }

      // Lucro Ilíquido Pedido = soma do subtotal (valor dos produtos) dos pedidos pagos
      const cGrossProfit = cSubtotalPaid;
      const pGrossProfit = pSubtotalPaid;

      // Taxa de Conversão Captado = pedidos captados / sessões
      const cConvRateCaptured = cSessions > 0 ? (cOrdersCaptured / cSessions) * 100 : 0;
      const pConvRateCaptured = pSessions > 0 ? (pOrdersCaptured / pSessions) * 100 : 0;

      // ROAS Faturado = receita aprovada / investimento
      const cRoasInvoiced = cSpend > 0 ? cRevenueApproved / cSpend : 0;
      const pRoasInvoiced = pSpend > 0 ? pRevenueApproved / pSpend : 0;

      // Taxa Aprovação (pedidos) = pedidos pagos / pedidos captados
      const cApprovalRateOrders = cOrdersCaptured > 0 ? (cOrdersPaid / cOrdersCaptured) * 100 : 0;
      const pApprovalRateOrders = pOrdersCaptured > 0 ? (pOrdersPaid / pOrdersCaptured) * 100 : 0;
      
      // Taxa Aprovação (receita) = receita aprovada / receita captada
      const cApprovalRateRevenue = cRevenueCaptured > 0 ? (cRevenueApproved / cRevenueCaptured) * 100 : 0;
      const pApprovalRateRevenue = pRevenueCaptured > 0 ? (pRevenueApproved / pRevenueCaptured) * 100 : 0;

      // Ticket Médio Captado = receita captada / pedidos captados
      const cAvgTicketCaptured = cOrdersCaptured > 0 ? cRevenueCaptured / cOrdersCaptured : 0;
      const pAvgTicketCaptured = pOrdersCaptured > 0 ? pRevenueCaptured / pOrdersCaptured : 0;
      
      // Ticket Médio Faturado = receita aprovada / pedidos pagos
      const cAvgTicketApproved = cOrdersPaid > 0 ? cRevenueApproved / cOrdersPaid : 0;
      const pAvgTicketApproved = pOrdersPaid > 0 ? pRevenueApproved / pOrdersPaid : 0;

      // Taxa Conversão (pagos) = pedidos pagos / sessões
      const cConvRate = cSessions > 0 ? (cOrdersPaid / cSessions) * 100 : 0;
      const pConvRate = pSessions > 0 ? (pOrdersPaid / pSessions) * 100 : 0;
      
      // CPS Geral = investimento total / sessões
      const cCps = cSessions > 0 ? cSpend / cSessions : 0;
      const pCps = pSessions > 0 ? pSpend / pSessions : 0;

      // CPA = investimento total / pedidos pagos
      const cCpa = cOrdersPaid > 0 ? cSpend / cOrdersPaid : 0;
      const pCpa = pOrdersPaid > 0 ? pSpend / pOrdersPaid : 0;

      // % Pedidos Frete Grátis = pedidos frete grátis / total pedidos
      const cFreeShippingPct = cOrdersAll.length > 0 ? (cFreeShipping / cOrdersAll.length) * 100 : 0;
      const pFreeShippingPct = pOrdersAll.length > 0 ? (pFreeShipping / pOrdersAll.length) * 100 : 0;

      // Produtos por Pedido = total produtos / pedidos pagos
      const cProductsPerOrder = (cOrdersPaidArr.length > 0 && isFinite(cTotalProducts) && cTotalProducts > 0) 
        ? cTotalProducts / cOrdersPaidArr.length 
        : 0;
      const pProductsPerOrder = (pOrdersPaidArr.length > 0 && isFinite(pTotalProducts) && pTotalProducts > 0) 
        ? pTotalProducts / pOrdersPaidArr.length 
        : 0;

      // FIXED: Preço Médio Produto = soma(valor × qtd) / total produtos
      const cAvgProductPrice = (cTotalProducts > 0 && isFinite(cTotalProducts)) 
        ? cProductValueSum / cTotalProducts 
        : 0;
      const pAvgProductPrice = (pTotalProducts > 0 && isFinite(pTotalProducts)) 
        ? pProductValueSum / pTotalProducts 
        : 0;

      // LTV 12 meses - calculado com dados reais dos últimos 12 meses
      const cLtv12m = ltvData?.ltv || cAvgTicketApproved * 1.2; // Fallback se não tiver dados suficientes
      const pLtv12m = cLtv12m; // LTV não muda significativamente mês a mês

      return {
        // Linha 1 - Receita e Valores
        revenueCaptured: calcMetric(cRevenueCaptured, pRevenueCaptured),
        revenueApproved: calcMetric(cRevenueApproved, pRevenueApproved),
        grossProfit: calcMetric(cGrossProfit, pGrossProfit),
        totalSpend: calcMetric(cSpend, pSpend),
        metaAdsSpend: calcMetric(cMetaSpend, pMetaSpend),
        freeShippingOrders: calcMetric(cFreeShipping, pFreeShipping),
        
        // Linha 2 - Pedidos e Performance
        ordersCaptured: calcMetric(cOrdersCaptured, pOrdersCaptured),
        ordersInvoiced: calcMetric(cOrdersPaid, pOrdersPaid),
        conversionRateCaptured: calcMetric(cConvRateCaptured, pConvRateCaptured),
        roasInvoiced: calcMetric(cRoasInvoiced, pRoasInvoiced),
        googleAdsSpend: calcMetric(cGoogleSpend, pGoogleSpend),
        freeShippingPct: calcMetric(cFreeShippingPct, pFreeShippingPct),
        
        // Linha 3 - Taxas
        approvalRateOrders: calcMetric(cApprovalRateOrders, pApprovalRateOrders),
        avgTicketCaptured: calcMetric(cAvgTicketCaptured, pAvgTicketCaptured),
        conversionRate: calcMetric(cConvRate, pConvRate),
        sessions: calcMetric(cSessions, pSessions),
        cps: calcMetric(cCps, pCps),
        ltv12m: calcMetric(cLtv12m, pLtv12m),
        
        // Linha 4 - Produtos e Custos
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
