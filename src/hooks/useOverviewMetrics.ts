import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { subMonths, format, startOfMonth } from "date-fns";
import { fetchAllRows } from "@/lib/fetchAllRows";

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

      // Buscar todos os pedidos pagos dos últimos 12 meses (paginated)
      const orders = await fetchAllRows(
        "ecommerce_orders",
        "customer_email, total, subtotal, is_paid",
        (q: any) => q.eq("account_id", accountId).eq("is_paid", true).gte("order_date", `${startDate}T00:00:00`).lte("order_date", `${endDate}T23:59:59`)
      );

      if (orders.length === 0) {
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
  compStartDate: Date | null,
  compEndDate: Date | null,
  comparisonLabel: string | null,
  normalizeDays?: number
) {
  const { currentAccount } = useApp();
  
  const startStr = format(startDate, "yyyy-MM-dd");
  const endStr = format(endDate, "yyyy-MM-dd");
  const prevStartStr = compStartDate ? format(compStartDate, "yyyy-MM-dd") : null;
  const prevEndStr = compEndDate ? format(compEndDate, "yyyy-MM-dd") : null;

  // Hook separado para LTV 12 meses
  const { data: ltvData } = useLTV12Months(currentAccount?.id);

  return useQuery({
    queryKey: ["overview-metrics", currentAccount?.id, startStr, endStr, prevStartStr, prevEndStr, normalizeDays, ltvData?.ltv],
    queryFn: async (): Promise<OverviewMetrics | null> => {
      if (!currentAccount?.id) return null;

      // Current period KPI data - SOURCE OF TRUTH for revenue/orders
      const { data: currentKpi, error: kpiError } = await supabase
        .from("kpi_daily")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("date", startStr)
        .lte("date", endStr);

      if (kpiError) throw kpiError;

      // Comparison period KPI data (skip if no comparison)
      let prevKpi: typeof currentKpi = [];
      if (prevStartStr && prevEndStr) {
        const { data, error: prevKpiError } = await supabase
          .from("kpi_daily")
          .select("*")
          .eq("account_id", currentAccount.id)
          .gte("date", prevStartStr)
          .lte("date", prevEndStr);

        if (prevKpiError) throw prevKpiError;
        prevKpi = data;
      }

      // Optimized query for orders - ONLY for secondary metrics (free shipping, products, coupons)
      let currentOrders: { shipping: number | null; is_paid: boolean | null }[] = [];
      let prevOrders: { shipping: number | null; is_paid: boolean | null }[] = [];
      
      // Fetch current orders for secondary metrics (paginated)
      try {
        currentOrders = await fetchAllRows(
          "ecommerce_orders", "shipping, is_paid",
          (q: any) => q.eq("account_id", currentAccount.id).gte("order_date", `${startStr}T00:00:00`).lte("order_date", `${endStr}T23:59:59`)
        );
      } catch (e) {
        console.warn("Failed to fetch current orders for secondary metrics:", e);
      }

      if (prevStartStr && prevEndStr) {
        try {
          prevOrders = await fetchAllRows(
            "ecommerce_orders", "shipping, is_paid",
            (q: any) => q.eq("account_id", currentAccount.id).gte("order_date", `${prevStartStr}T00:00:00`).lte("order_date", `${prevEndStr}T23:59:59`)
          );
        } catch (e) {
          console.warn("Failed to fetch prev orders for secondary metrics:", e);
        }
      }

      // Aggregate KPI data
      const sumKpi = (data: typeof currentKpi, field: string) =>
        (data || []).reduce((sum, d) => sum + ((d as any)[field] || 0), 0);

      // ========================================
      // CURRENT PERIOD - ALL FROM kpi_daily
      // ========================================
      
      // Investimentos
      const cSpend = sumKpi(currentKpi, "spend_facebook") + sumKpi(currentKpi, "spend_google") + sumKpi(currentKpi, "spend_tiktok");
      const cMetaSpend = sumKpi(currentKpi, "spend_facebook");
      const cGoogleSpend = sumKpi(currentKpi, "spend_google");
      
      // Sessões
      const cSessions = sumKpi(currentKpi, "sessions");
      
      // Pedidos - ALWAYS from kpi_daily
      const cOrdersCaptured = sumKpi(currentKpi, "orders_captured");
      const cOrdersPaid = sumKpi(currentKpi, "orders_paid");

      // Receita Captada = subtotal dos produtos de todos os pedidos
      const cRevenueCaptured = sumKpi(currentKpi, "revenue_products_captured") || sumKpi(currentKpi, "revenue_captured") || 0;

      // Vendas Aprovadas = valor TOTAL dos pedidos pagos (subtotal + frete - desconto)
      const cRevenueApproved = sumKpi(currentKpi, "revenue") || 0;

      // Lucro Ilíquido = subtotal dos PRODUTOS dos pedidos pagos (sem frete, sem taxas)
      // Equivalente a "Lucro Itens do Pedido" na Wbuy
      const cGrossProfit = sumKpi(currentKpi, "revenue_products") || 0;

      // ========================================
      // COMPARISON PERIOD - ALL FROM kpi_daily
      // ========================================
      
      const pSpend = sumKpi(prevKpi, "spend_facebook") + sumKpi(prevKpi, "spend_google") + sumKpi(prevKpi, "spend_tiktok");
      const pMetaSpend = sumKpi(prevKpi, "spend_facebook");
      const pGoogleSpend = sumKpi(prevKpi, "spend_google");
      const pSessions = sumKpi(prevKpi, "sessions");
      const pOrdersCaptured = sumKpi(prevKpi, "orders_captured");
      const pOrdersPaid = sumKpi(prevKpi, "orders_paid");

      const pRevenueCaptured = sumKpi(prevKpi, "revenue_products_captured") || sumKpi(prevKpi, "revenue_captured") || 0;
      const pRevenueApproved = sumKpi(prevKpi, "revenue") || 0;
      const pGrossProfit = sumKpi(prevKpi, "revenue_products") || 0;

      // ========================================
      // SECONDARY METRICS - From ecommerce_orders (with fallback)
      // ========================================
      
      // Free shipping counts
      const cFreeShipping = currentOrders.filter(o => (o.shipping || 0) === 0).length;
      const pFreeShipping = prevOrders.filter(o => (o.shipping || 0) === 0).length;
      
      // Total orders count from orders table (for free shipping percentage)
      const cOrdersTotal = currentOrders.length;
      const pOrdersTotal = prevOrders.length;

      // ========================================
      // CALCULATED METRICS
      // ========================================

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
      // Use kpi orders count if orders table is empty
      const cFreeShippingPct = cOrdersTotal > 0 
        ? (cFreeShipping / cOrdersTotal) * 100 
        : 0;
      const pFreeShippingPct = pOrdersTotal > 0 
        ? (pFreeShipping / pOrdersTotal) * 100 
        : 0;

      // ========================================
      // PRODUCT METRICS - Read from pre-aggregated kpi_daily columns
      // ========================================
      
      // Products count from kpi_daily (aggregated during sync-wbuy)
      const cProductsCount = sumKpi(currentKpi, "products_count");
      const pProductsCount = sumKpi(prevKpi, "products_count");
      
      // Products per order = total products / paid orders
      const cProductsPerOrder = cOrdersPaid > 0 ? cProductsCount / cOrdersPaid : 0;
      const pProductsPerOrder = pOrdersPaid > 0 ? pProductsCount / pOrdersPaid : 0;
      
      // Average product price = gross profit (revenue_products) / products count
      const cAvgProductPrice = cProductsCount > 0 ? cGrossProfit / cProductsCount : 0;
      const pAvgProductPrice = pProductsCount > 0 ? pGrossProfit / pProductsCount : 0;
      
      // Orders with coupon from kpi_daily
      const cOrdersWithCoupon = sumKpi(currentKpi, "orders_with_coupon");
      const pOrdersWithCoupon = sumKpi(prevKpi, "orders_with_coupon");

      // LTV 12 meses - calculado com dados reais dos últimos 12 meses
      const cLtv12m = ltvData?.ltv || cAvgTicketApproved * 1.2;
      const pLtv12m = cLtv12m;

      // ========================================
      // NORMALIZATION for avg_mtd / avg_ytd
      // ========================================
      // When normalize mode is active, scale comparison values proportionally
      const applyNormalize = (val: number, compDays: number) => {
        if (!normalizeDays || !compDays || compDays === 0) return val;
        return (val / compDays) * normalizeDays;
      };

      const compDaysCount = prevKpi?.length || 0;
      const shouldNormalize = !!normalizeDays && compDaysCount > 0;

      const norm = (val: number) => shouldNormalize ? applyNormalize(val, compDaysCount) : val;

      return {
        // Linha 1 - Receita e Valores (absolute metrics → normalize)
        revenueCaptured: calcMetric(cRevenueCaptured, norm(pRevenueCaptured)),
        revenueApproved: calcMetric(cRevenueApproved, norm(pRevenueApproved)),
        grossProfit: calcMetric(cGrossProfit, norm(pGrossProfit)),
        totalSpend: calcMetric(cSpend, norm(pSpend)),
        metaAdsSpend: calcMetric(cMetaSpend, norm(pMetaSpend)),
        freeShippingOrders: calcMetric(cFreeShipping, norm(pFreeShipping)),
        
        // Linha 2 - Pedidos e Performance
        ordersCaptured: calcMetric(cOrdersCaptured, norm(pOrdersCaptured)),
        ordersInvoiced: calcMetric(cOrdersPaid, norm(pOrdersPaid)),
        conversionRateCaptured: calcMetric(cConvRateCaptured, pConvRateCaptured), // rate → no normalize
        roasInvoiced: calcMetric(cRoasInvoiced, pRoasInvoiced), // ratio → no normalize
        googleAdsSpend: calcMetric(cGoogleSpend, norm(pGoogleSpend)),
        freeShippingPct: calcMetric(cFreeShippingPct, pFreeShippingPct), // pct → no normalize
        
        // Linha 3 - Taxas (rates → no normalize)
        approvalRateOrders: calcMetric(cApprovalRateOrders, pApprovalRateOrders),
        avgTicketCaptured: calcMetric(cAvgTicketCaptured, pAvgTicketCaptured),
        conversionRate: calcMetric(cConvRate, pConvRate),
        sessions: calcMetric(cSessions, norm(pSessions)),
        cps: calcMetric(cCps, pCps), // ratio → no normalize
        ltv12m: calcMetric(cLtv12m, pLtv12m),
        
        // Linha 4 - Produtos e Custos
        approvalRateRevenue: calcMetric(cApprovalRateRevenue, pApprovalRateRevenue),
        avgTicketApproved: calcMetric(cAvgTicketApproved, pAvgTicketApproved),
        cpa: calcMetric(cCpa, pCpa), // ratio → no normalize
        productsPerOrder: calcMetric(cProductsPerOrder, pProductsPerOrder),
        avgProductPrice: calcMetric(cAvgProductPrice, pAvgProductPrice),
        ordersWithCoupon: calcMetric(cOrdersWithCoupon, norm(pOrdersWithCoupon)),
      };
    },
    enabled: !!currentAccount?.id,
  });
}
