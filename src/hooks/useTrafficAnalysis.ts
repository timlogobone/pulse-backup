import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format, eachMonthOfInterval, startOfMonth, endOfMonth } from "date-fns";

export interface TrafficMetrics {
  sessions: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  pageViews: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  users: { value: number | null; delta: number; deltaType: "neutral"; previousValue: number | null };
  newUsers: { value: number | null; delta: number; deltaType: "neutral"; previousValue: number | null };
  avgSessionDuration: { value: number | null; delta: number; deltaType: "neutral"; previousValue: number | null };
  bounceRate: { value: number | null; delta: number; deltaType: "neutral"; previousValue: number | null };
  
  // Sessions by channel
  sessionsPaidMedia: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  sessionsOrganic: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  sessionsFacebook: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  sessionsGoogle: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  sessionsTiktok: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  sessionsDirect: { value: number | null; delta: number; deltaType: "neutral"; previousValue: number | null };
  
  // Funnel metrics
  sessionsWithView: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  sessionsWithAddToCart: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  sessionsWithCheckout: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  conversionRate: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
}

export interface SessionsChartData {
  date: string;
  sessions: number;
  engagedSessions: number;
}

export interface FunnelData {
  sessions: number;
  viewPage: number;
  addToCart: number;
  checkout: number;
  purchase: number;
}

export interface MonthlyFunnelData {
  month: string;
  monthLabel: string;
  viewPage: number;
  addToCart: number;
  checkout: number;
  purchase: number;
  viewToCart: number;
  cartToCheckout: number;
  checkoutToPurchase: number;
}

export interface ProductConversionItem {
  productName: string;
  pageViews: number | null; // Not available yet
  paidValue: number;
  conversionRate: number;
  paidOrders: number;
  paidProducts: number;
}

export interface StateConversionItem {
  state: string;
  conversionRate: number;
  sessions: number | null; // Not available yet
  orders: number;
}

export interface TrafficAnalysisData {
  metrics: TrafficMetrics;
  sessionsChart: SessionsChartData[];
  funnel: FunnelData;
  monthlyFunnel: MonthlyFunnelData[];
  productConversion: ProductConversionItem[];
  stateConversion: StateConversionItem[];
}

function calculateDelta(current: number, previous: number): { delta: number; deltaType: "positive" | "negative" | "neutral" } {
  if (previous === 0) return { delta: 0, deltaType: "neutral" };
  const delta = ((current - previous) / previous) * 100;
  return {
    delta,
    deltaType: delta > 0 ? "positive" : delta < 0 ? "negative" : "neutral"
  };
}

export function useTrafficAnalysis(
  startDate: Date,
  endDate: Date,
  compStartDate: Date,
  compEndDate: Date
) {
  const { currentAccount } = useApp();

  return useQuery({
    queryKey: ["traffic-analysis", currentAccount?.id, startDate, endDate, compStartDate, compEndDate],
    queryFn: async (): Promise<TrafficAnalysisData> => {
      if (!currentAccount?.id) throw new Error("No account selected");

      const formatDate = (d: Date) => format(d, "yyyy-MM-dd");

      // Fetch current period KPI data
      const { data: currentKpi, error: kpiError } = await supabase
        .from("kpi_daily")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("date", formatDate(startDate))
        .lte("date", formatDate(endDate))
        .order("date", { ascending: true });

      if (kpiError) throw kpiError;

      // Fetch comparison period KPI data
      const { data: compKpi, error: compError } = await supabase
        .from("kpi_daily")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("date", formatDate(compStartDate))
        .lte("date", formatDate(compEndDate));

      if (compError) throw compError;

      // Fetch orders for product and state analysis
      const { data: orders, error: ordersError } = await supabase
        .from("ecommerce_orders")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("order_date", formatDate(startDate))
        .lte("order_date", formatDate(endDate));

      if (ordersError) throw ordersError;

      // Aggregate current period
      const currentAgg = (currentKpi || []).reduce(
        (acc, row) => ({
          sessions: acc.sessions + (Number(row.sessions) || 0),
          viewPage: acc.viewPage + (Number(row.view_page) || 0),
          addToCart: acc.addToCart + (Number(row.add_to_cart) || 0),
          checkout: acc.checkout + (Number(row.initiate_checkout) || 0),
          purchase: acc.purchase + (Number(row.purchase) || 0),
          sessionsFacebook: acc.sessionsFacebook + (Number(row.sessions_facebook) || 0),
          sessionsGoogle: acc.sessionsGoogle + (Number(row.sessions_google) || 0),
          sessionsOrganic: acc.sessionsOrganic + (Number(row.sessions_organic) || 0),
          sessionsTiktok: acc.sessionsTiktok + (Number(row.sessions_tiktok) || 0),
          ordersPaid: acc.ordersPaid + (Number(row.orders_paid) || 0),
        }),
        { sessions: 0, viewPage: 0, addToCart: 0, checkout: 0, purchase: 0, sessionsFacebook: 0, sessionsGoogle: 0, sessionsOrganic: 0, sessionsTiktok: 0, ordersPaid: 0 }
      );

      // Aggregate comparison period
      const compAgg = (compKpi || []).reduce(
        (acc, row) => ({
          sessions: acc.sessions + (Number(row.sessions) || 0),
          viewPage: acc.viewPage + (Number(row.view_page) || 0),
          addToCart: acc.addToCart + (Number(row.add_to_cart) || 0),
          checkout: acc.checkout + (Number(row.initiate_checkout) || 0),
          purchase: acc.purchase + (Number(row.purchase) || 0),
          sessionsFacebook: acc.sessionsFacebook + (Number(row.sessions_facebook) || 0),
          sessionsGoogle: acc.sessionsGoogle + (Number(row.sessions_google) || 0),
          sessionsOrganic: acc.sessionsOrganic + (Number(row.sessions_organic) || 0),
          sessionsTiktok: acc.sessionsTiktok + (Number(row.sessions_tiktok) || 0),
          ordersPaid: acc.ordersPaid + (Number(row.orders_paid) || 0),
        }),
        { sessions: 0, viewPage: 0, addToCart: 0, checkout: 0, purchase: 0, sessionsFacebook: 0, sessionsGoogle: 0, sessionsOrganic: 0, sessionsTiktok: 0, ordersPaid: 0 }
      );

      const sessionsPaidMedia = currentAgg.sessionsFacebook + currentAgg.sessionsGoogle + currentAgg.sessionsTiktok;
      const compSessionsPaidMedia = compAgg.sessionsFacebook + compAgg.sessionsGoogle + compAgg.sessionsTiktok;
      const convRate = currentAgg.sessions > 0 ? (currentAgg.ordersPaid / currentAgg.sessions) * 100 : 0;
      const compConvRate = compAgg.sessions > 0 ? (compAgg.ordersPaid / compAgg.sessions) * 100 : 0;

      // Build metrics
      const metrics: TrafficMetrics = {
        sessions: { value: currentAgg.sessions, ...calculateDelta(currentAgg.sessions, compAgg.sessions), previousValue: compAgg.sessions },
        pageViews: { value: currentAgg.viewPage, ...calculateDelta(currentAgg.viewPage, compAgg.viewPage), previousValue: compAgg.viewPage },
        users: { value: null, delta: 0, deltaType: "neutral", previousValue: null },
        newUsers: { value: null, delta: 0, deltaType: "neutral", previousValue: null },
        avgSessionDuration: { value: null, delta: 0, deltaType: "neutral", previousValue: null },
        bounceRate: { value: null, delta: 0, deltaType: "neutral", previousValue: null },
        
        sessionsPaidMedia: { value: sessionsPaidMedia, ...calculateDelta(sessionsPaidMedia, compSessionsPaidMedia), previousValue: compSessionsPaidMedia },
        sessionsOrganic: { value: currentAgg.sessionsOrganic, ...calculateDelta(currentAgg.sessionsOrganic, compAgg.sessionsOrganic), previousValue: compAgg.sessionsOrganic },
        sessionsFacebook: { value: currentAgg.sessionsFacebook, ...calculateDelta(currentAgg.sessionsFacebook, compAgg.sessionsFacebook), previousValue: compAgg.sessionsFacebook },
        sessionsGoogle: { value: currentAgg.sessionsGoogle, ...calculateDelta(currentAgg.sessionsGoogle, compAgg.sessionsGoogle), previousValue: compAgg.sessionsGoogle },
        sessionsTiktok: { value: currentAgg.sessionsTiktok, ...calculateDelta(currentAgg.sessionsTiktok, compAgg.sessionsTiktok), previousValue: compAgg.sessionsTiktok },
        sessionsDirect: { value: null, delta: 0, deltaType: "neutral", previousValue: null },
        
        sessionsWithView: { value: currentAgg.viewPage, ...calculateDelta(currentAgg.viewPage, compAgg.viewPage), previousValue: compAgg.viewPage },
        sessionsWithAddToCart: { value: currentAgg.addToCart, ...calculateDelta(currentAgg.addToCart, compAgg.addToCart), previousValue: compAgg.addToCart },
        sessionsWithCheckout: { value: currentAgg.checkout, ...calculateDelta(currentAgg.checkout, compAgg.checkout), previousValue: compAgg.checkout },
        conversionRate: { value: convRate, ...calculateDelta(convRate, compConvRate), previousValue: compConvRate },
      };

      // Sessions chart data
      const sessionsChart: SessionsChartData[] = (currentKpi || []).map(row => ({
        date: format(new Date(row.date), "dd/MM"),
        sessions: Number(row.sessions) || 0,
        engagedSessions: (Number(row.add_to_cart) || 0) + (Number(row.initiate_checkout) || 0) + (Number(row.purchase) || 0),
      }));

      // Funnel data
      const funnel: FunnelData = {
        sessions: currentAgg.sessions,
        viewPage: currentAgg.viewPage,
        addToCart: currentAgg.addToCart,
        checkout: currentAgg.checkout,
        purchase: currentAgg.purchase,
      };

      // Monthly funnel data (last 6 months)
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
      const months = eachMonthOfInterval({ start: startOfMonth(sixMonthsAgo), end: endOfMonth(new Date()) });

      const { data: monthlyKpi } = await supabase
        .from("kpi_daily")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("date", format(months[0], "yyyy-MM-dd"))
        .lte("date", format(endOfMonth(new Date()), "yyyy-MM-dd"));

      const monthlyFunnel: MonthlyFunnelData[] = months.map(month => {
        const monthStr = format(month, "yyyy-MM");
        const monthData = (monthlyKpi || []).filter(r => r.date.startsWith(monthStr));
        
        const agg = monthData.reduce(
          (acc, row) => ({
            viewPage: acc.viewPage + (Number(row.view_page) || 0),
            addToCart: acc.addToCart + (Number(row.add_to_cart) || 0),
            checkout: acc.checkout + (Number(row.initiate_checkout) || 0),
            purchase: acc.purchase + (Number(row.purchase) || 0),
          }),
          { viewPage: 0, addToCart: 0, checkout: 0, purchase: 0 }
        );

        return {
          month: monthStr,
          monthLabel: format(month, "MMM/yy"),
          viewPage: agg.viewPage,
          addToCart: agg.addToCart,
          checkout: agg.checkout,
          purchase: agg.purchase,
          viewToCart: agg.viewPage > 0 ? (agg.addToCart / agg.viewPage) * 100 : 0,
          cartToCheckout: agg.addToCart > 0 ? (agg.checkout / agg.addToCart) * 100 : 0,
          checkoutToPurchase: agg.checkout > 0 ? (agg.purchase / agg.checkout) * 100 : 0,
        };
      });

      // Product conversion (from orders)
      const productMap = new Map<string, { value: number; orders: number; products: number }>();
      (orders || []).filter(o => o.is_paid).forEach(order => {
        const rawData = order.raw_data as any;
        const items = rawData?.itens || [];
        items.forEach((item: any) => {
          const name = item.nome || item.produto || "Produto Desconhecido";
          const existing = productMap.get(name) || { value: 0, orders: 0, products: 0 };
          productMap.set(name, {
            value: existing.value + (Number(item.total) || Number(item.valor) || 0),
            orders: existing.orders + 1,
            products: existing.products + (Number(item.quantidade) || 1),
          });
        });
      });

      const productConversion: ProductConversionItem[] = Array.from(productMap.entries())
        .map(([name, data]) => ({
          productName: name,
          pageViews: null, // Not available
          paidValue: data.value,
          conversionRate: 0, // Cannot calculate without page views
          paidOrders: data.orders,
          paidProducts: data.products,
        }))
        .sort((a, b) => b.paidValue - a.paidValue)
        .slice(0, 50);

      // State conversion (from orders)
      const stateMap = new Map<string, number>();
      (orders || []).filter(o => o.is_paid).forEach(order => {
        const rawData = order.raw_data as any;
        const state = rawData?.cliente?.uf || rawData?.endereco?.uf || "(não informado)";
        stateMap.set(state, (stateMap.get(state) || 0) + 1);
      });

      const stateConversion: StateConversionItem[] = Array.from(stateMap.entries())
        .map(([state, orderCount]) => ({
          state,
          conversionRate: 0, // Cannot calculate without sessions by state
          sessions: null,
          orders: orderCount,
        }))
        .sort((a, b) => b.orders - a.orders);

      return {
        metrics,
        sessionsChart,
        funnel,
        monthlyFunnel,
        productConversion,
        stateConversion,
      };
    },
    enabled: !!currentAccount?.id,
  });
}
