import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format, eachMonthOfInterval, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";

export interface TrafficMetrics {
  sessions: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  pageViews: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  users: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  newUsers: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  avgSessionDuration: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  bounceRate: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  
  // Sessions by channel
  sessionsPaidMedia: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  sessionsOrganic: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  sessionsFacebook: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  sessionsGoogle: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  sessionsTiktok: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  sessionsDirect: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  
  // New channels
  sessionsWhatsapp: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  sessionsEmail: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  sessionsSocial: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  
  // Funnel metrics - renamed for clarity
  viewItemEvents: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  addToCartEvents: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  checkoutEvents: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
  conversionRate: { value: number; delta: number; deltaType: "positive" | "negative" | "neutral"; previousValue: number };
}

export interface SessionsChartData {
  date: string;
  sessions: number;
  engagedSessions: number;
}

export interface SessionsByChannelChartData {
  date: string;
  total: number;
  meta: number;
  google: number;
  organic: number;
  direct: number;
  tiktok: number;
  other: number;
}

export interface SpendAggregation {
  spend: number;
  compSpend: number;
  spendMeta: number;
  compSpendMeta: number;
  spendGoogle: number;
  compSpendGoogle: number;
  spendTiktok: number;
  compSpendTiktok: number;
}

export interface FunnelData {
  users: number;
  sessions: number;
  viewItem: number;
  addToCart: number;
  checkout: number;
  purchase: number;
}

export interface MonthlyFunnelData {
  month: string;
  monthLabel: string;
  users: number;
  viewItem: number;
  addToCart: number;
  checkout: number;
  purchase: number;
  userToCart: number;
  cartToCheckout: number;
  checkoutToPurchase: number;
}

export interface ChannelDistribution {
  name: string;
  value: number;
  color: string;
}

export interface ProductConversionItem {
  productName: string;
  pageViews: number | null;
  paidValue: number;
  conversionRate: number;
  paidOrders: number;
  paidProducts: number;
}

export interface StateConversionItem {
  state: string;
  conversionRate: number;
  sessions: number | null;
  orders: number;
}

export interface CPSByDayData {
  date: string;
  cpsGeral: number;
  cpsMeta: number;
  cpsGoogle: number;
  cpsTiktok: number;
}

export interface TrafficAnalysisData {
  metrics: TrafficMetrics;
  sessionsChart: SessionsChartData[];
  sessionsByChannelChart: SessionsByChannelChartData[];
  cpsByDayChart: CPSByDayData[];
  funnel: FunnelData;
  monthlyFunnel: MonthlyFunnelData[];
  channelDistribution: ChannelDistribution[];
  productConversion: ProductConversionItem[];
  stateConversion: StateConversionItem[];
  spendAgg: SpendAggregation;
}

function calculateDelta(current: number, previous: number): { delta: number; deltaType: "positive" | "negative" | "neutral" } {
  if (previous === 0) return { delta: 0, deltaType: "neutral" };
  const delta = ((current - previous) / previous) * 100;
  return {
    delta,
    deltaType: delta > 0 ? "positive" : delta < 0 ? "negative" : "neutral"
  };
}

function weightedAverage(values: number[], weights: number[]): number {
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  if (totalWeight === 0) return 0;
  const weightedSum = values.reduce((acc, val, i) => acc + val * weights[i], 0);
  return weightedSum / totalWeight;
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

      // Note: product-level queries for funnel removed — funnel now uses users_view_item/users_add_to_cart/users_begin_checkout from kpi_daily

      // Aggregate current period
      const currentAgg = (currentKpi || []).reduce(
        (acc, row) => ({
          sessions: acc.sessions + (Number(row.sessions) || 0),
          users: acc.users + (Number(row.users) || 0),
          newUsers: acc.newUsers + (Number(row.new_users) || 0),
          viewPage: acc.viewPage + (Number(row.view_page) || 0),
          addToCart: acc.addToCart + (Number(row.add_to_cart) || 0),
          checkout: acc.checkout + (Number(row.initiate_checkout) || 0),
          purchase: acc.purchase + (Number(row.purchase) || 0),
          usersViewItem: acc.usersViewItem + (Number((row as Record<string, unknown>).users_view_item) || 0),
          usersAddToCart: acc.usersAddToCart + (Number((row as Record<string, unknown>).users_add_to_cart) || 0),
          usersBeginCheckout: acc.usersBeginCheckout + (Number((row as Record<string, unknown>).users_begin_checkout) || 0),
          sessionsFacebook: acc.sessionsFacebook + (Number(row.sessions_facebook) || 0),
          sessionsGoogle: acc.sessionsGoogle + (Number(row.sessions_google) || 0),
          sessionsOrganic: acc.sessionsOrganic + (Number(row.sessions_organic) || 0),
          sessionsTiktok: acc.sessionsTiktok + (Number(row.sessions_tiktok) || 0),
          sessionsDirect: acc.sessionsDirect + (Number(row.sessions_direct) || 0),
          sessionsWhatsapp: acc.sessionsWhatsapp + (Number((row as Record<string, unknown>).sessions_whatsapp) || 0),
          sessionsEmail: acc.sessionsEmail + (Number((row as Record<string, unknown>).sessions_email) || 0),
          sessionsSocial: acc.sessionsSocial + (Number((row as Record<string, unknown>).sessions_social) || 0),
          ordersPaid: acc.ordersPaid + (Number(row.orders_paid) || 0),
          bounceRates: [...acc.bounceRates, Number(row.bounce_rate) || 0],
          avgDurations: [...acc.avgDurations, Number(row.avg_session_duration) || 0],
          sessionWeights: [...acc.sessionWeights, Number(row.sessions) || 0],
        }),
        { 
          sessions: 0, users: 0, newUsers: 0, viewPage: 0, addToCart: 0, checkout: 0, purchase: 0, 
          usersViewItem: 0, usersAddToCart: 0, usersBeginCheckout: 0,
          sessionsFacebook: 0, sessionsGoogle: 0, sessionsOrganic: 0, sessionsTiktok: 0, sessionsDirect: 0, 
          sessionsWhatsapp: 0, sessionsEmail: 0, sessionsSocial: 0,
          ordersPaid: 0, bounceRates: [] as number[], avgDurations: [] as number[], sessionWeights: [] as number[]
        }
      );

      // Aggregate comparison period
      const compAgg = (compKpi || []).reduce(
        (acc, row) => ({
          sessions: acc.sessions + (Number(row.sessions) || 0),
          users: acc.users + (Number(row.users) || 0),
          newUsers: acc.newUsers + (Number(row.new_users) || 0),
          viewPage: acc.viewPage + (Number(row.view_page) || 0),
          addToCart: acc.addToCart + (Number(row.add_to_cart) || 0),
          checkout: acc.checkout + (Number(row.initiate_checkout) || 0),
          purchase: acc.purchase + (Number(row.purchase) || 0),
          usersViewItem: acc.usersViewItem + (Number((row as Record<string, unknown>).users_view_item) || 0),
          usersAddToCart: acc.usersAddToCart + (Number((row as Record<string, unknown>).users_add_to_cart) || 0),
          usersBeginCheckout: acc.usersBeginCheckout + (Number((row as Record<string, unknown>).users_begin_checkout) || 0),
          sessionsFacebook: acc.sessionsFacebook + (Number(row.sessions_facebook) || 0),
          sessionsGoogle: acc.sessionsGoogle + (Number(row.sessions_google) || 0),
          sessionsOrganic: acc.sessionsOrganic + (Number(row.sessions_organic) || 0),
          sessionsTiktok: acc.sessionsTiktok + (Number(row.sessions_tiktok) || 0),
          sessionsDirect: acc.sessionsDirect + (Number(row.sessions_direct) || 0),
          sessionsWhatsapp: acc.sessionsWhatsapp + (Number((row as Record<string, unknown>).sessions_whatsapp) || 0),
          sessionsEmail: acc.sessionsEmail + (Number((row as Record<string, unknown>).sessions_email) || 0),
          sessionsSocial: acc.sessionsSocial + (Number((row as Record<string, unknown>).sessions_social) || 0),
          ordersPaid: acc.ordersPaid + (Number(row.orders_paid) || 0),
          bounceRates: [...acc.bounceRates, Number(row.bounce_rate) || 0],
          avgDurations: [...acc.avgDurations, Number(row.avg_session_duration) || 0],
          sessionWeights: [...acc.sessionWeights, Number(row.sessions) || 0],
        }),
        { 
          sessions: 0, users: 0, newUsers: 0, viewPage: 0, addToCart: 0, checkout: 0, purchase: 0, 
          usersViewItem: 0, usersAddToCart: 0, usersBeginCheckout: 0,
          sessionsFacebook: 0, sessionsGoogle: 0, sessionsOrganic: 0, sessionsTiktok: 0, sessionsDirect: 0, 
          sessionsWhatsapp: 0, sessionsEmail: 0, sessionsSocial: 0,
          ordersPaid: 0, bounceRates: [] as number[], avgDurations: [] as number[], sessionWeights: [] as number[]
        }
      );

      const sessionsPaidMedia = currentAgg.sessionsFacebook + currentAgg.sessionsGoogle + currentAgg.sessionsTiktok;
      const compSessionsPaidMedia = compAgg.sessionsFacebook + compAgg.sessionsGoogle + compAgg.sessionsTiktok;
      // Conversion rate uses total sessions (not just paid media)
      const convRate = currentAgg.sessions > 0 ? (currentAgg.ordersPaid / currentAgg.sessions) * 100 : 0;
      const compConvRate = compAgg.sessions > 0 ? (compAgg.ordersPaid / compAgg.sessions) * 100 : 0;
      
      // Weighted averages for bounce rate and session duration
      const currentBounceRate = weightedAverage(currentAgg.bounceRates, currentAgg.sessionWeights);
      const compBounceRate = weightedAverage(compAgg.bounceRates, compAgg.sessionWeights);
      const currentAvgDuration = weightedAverage(currentAgg.avgDurations, currentAgg.sessionWeights);
      const compAvgDuration = weightedAverage(compAgg.avgDurations, compAgg.sessionWeights);

      // Calculate "Other" sessions (excluding all categorized sessions)
      const knownSessions = currentAgg.sessionsFacebook + currentAgg.sessionsGoogle + currentAgg.sessionsOrganic + 
        currentAgg.sessionsDirect + currentAgg.sessionsTiktok + currentAgg.sessionsWhatsapp + 
        currentAgg.sessionsEmail + currentAgg.sessionsSocial;
      const otherSessions = Math.max(0, currentAgg.sessions - knownSessions);
      const compKnownSessions = compAgg.sessionsFacebook + compAgg.sessionsGoogle + compAgg.sessionsOrganic + 
        compAgg.sessionsDirect + compAgg.sessionsTiktok + compAgg.sessionsWhatsapp + 
        compAgg.sessionsEmail + compAgg.sessionsSocial;
      const compOtherSessions = Math.max(0, compAgg.sessions - compKnownSessions);

      // Use values from database (now populated by sync-ga4)
      const sessionsWhatsapp = currentAgg.sessionsWhatsapp;
      const sessionsEmail = currentAgg.sessionsEmail;
      const sessionsSocial = currentAgg.sessionsSocial;
      const compSessionsWhatsapp = compAgg.sessionsWhatsapp;
      const compSessionsEmail = compAgg.sessionsEmail;
      const compSessionsSocial = compAgg.sessionsSocial;

      // Build metrics
      const metrics: TrafficMetrics = {
        sessions: { value: currentAgg.sessions, ...calculateDelta(currentAgg.sessions, compAgg.sessions), previousValue: compAgg.sessions },
        pageViews: { value: currentAgg.viewPage, ...calculateDelta(currentAgg.viewPage, compAgg.viewPage), previousValue: compAgg.viewPage },
        users: { value: currentAgg.users, ...calculateDelta(currentAgg.users, compAgg.users), previousValue: compAgg.users },
        newUsers: { value: currentAgg.newUsers, ...calculateDelta(currentAgg.newUsers, compAgg.newUsers), previousValue: compAgg.newUsers },
        avgSessionDuration: { value: currentAvgDuration, ...calculateDelta(currentAvgDuration, compAvgDuration), previousValue: compAvgDuration },
        bounceRate: { value: currentBounceRate, ...calculateDelta(currentBounceRate, compBounceRate), previousValue: compBounceRate },
        
        sessionsPaidMedia: { value: sessionsPaidMedia, ...calculateDelta(sessionsPaidMedia, compSessionsPaidMedia), previousValue: compSessionsPaidMedia },
        sessionsOrganic: { value: currentAgg.sessionsOrganic, ...calculateDelta(currentAgg.sessionsOrganic, compAgg.sessionsOrganic), previousValue: compAgg.sessionsOrganic },
        sessionsFacebook: { value: currentAgg.sessionsFacebook, ...calculateDelta(currentAgg.sessionsFacebook, compAgg.sessionsFacebook), previousValue: compAgg.sessionsFacebook },
        sessionsGoogle: { value: currentAgg.sessionsGoogle, ...calculateDelta(currentAgg.sessionsGoogle, compAgg.sessionsGoogle), previousValue: compAgg.sessionsGoogle },
        sessionsTiktok: { value: currentAgg.sessionsTiktok, ...calculateDelta(currentAgg.sessionsTiktok, compAgg.sessionsTiktok), previousValue: compAgg.sessionsTiktok },
        sessionsDirect: { value: currentAgg.sessionsDirect, ...calculateDelta(currentAgg.sessionsDirect, compAgg.sessionsDirect), previousValue: compAgg.sessionsDirect },
        
        // New channels
        sessionsWhatsapp: { value: sessionsWhatsapp, ...calculateDelta(sessionsWhatsapp, compSessionsWhatsapp), previousValue: compSessionsWhatsapp },
        sessionsEmail: { value: sessionsEmail, ...calculateDelta(sessionsEmail, compSessionsEmail), previousValue: compSessionsEmail },
        sessionsSocial: { value: sessionsSocial, ...calculateDelta(sessionsSocial, compSessionsSocial), previousValue: compSessionsSocial },
        
        // Funnel metrics - events (kept for cards that show event counts)
        viewItemEvents: { value: currentAgg.usersViewItem, ...calculateDelta(currentAgg.usersViewItem, compAgg.usersViewItem), previousValue: compAgg.usersViewItem },
        addToCartEvents: { value: currentAgg.addToCart, ...calculateDelta(currentAgg.addToCart, compAgg.addToCart), previousValue: compAgg.addToCart },
        checkoutEvents: { value: currentAgg.checkout, ...calculateDelta(currentAgg.checkout, compAgg.checkout), previousValue: compAgg.checkout },
        conversionRate: { value: convRate, ...calculateDelta(convRate, compConvRate), previousValue: compConvRate },
      };

      // Sessions chart data (legacy)
      const sessionsChart: SessionsChartData[] = (currentKpi || []).map(row => ({
        date: format(new Date(row.date), "dd/MM"),
        sessions: Number(row.sessions) || 0,
        engagedSessions: (Number(row.add_to_cart) || 0) + (Number(row.initiate_checkout) || 0) + (Number(row.purchase) || 0),
      }));

      // Sessions by channel chart (stacked area)
      const sessionsByChannelChart: SessionsByChannelChartData[] = (currentKpi || []).map(row => {
        const meta = Number(row.sessions_facebook) || 0;
        const google = Number(row.sessions_google) || 0;
        const organic = Number(row.sessions_organic) || 0;
        const direct = Number(row.sessions_direct) || 0;
        const tiktok = Number(row.sessions_tiktok) || 0;
        const total = Number(row.sessions) || 0;
        const known = meta + google + organic + direct + tiktok;
        return {
          date: format(new Date(row.date), "dd/MM"),
          total, meta, google, organic, direct, tiktok,
          other: Math.max(0, total - known),
        };
      });

      // CPS by day chart
      const safeCps = (s: number, sess: number) => (sess > 0 ? s / sess : 0);
      const cpsByDayChart: CPSByDayData[] = (currentKpi || []).map(row => {
        const spendTotal = (Number(row.spend_facebook) || 0) + (Number(row.spend_google) || 0) + (Number(row.spend_tiktok) || 0);
        const sessions = Number(row.sessions) || 0;
        const sessionsMeta = Number(row.sessions_facebook) || 0;
        const sessionsGoogle = Number(row.sessions_google) || 0;
        const sessionsTiktok = Number(row.sessions_tiktok) || 0;
        return {
          date: format(new Date(row.date), "dd/MM"),
          cpsGeral: safeCps(spendTotal, sessions),
          cpsMeta: safeCps(Number(row.spend_facebook) || 0, sessionsMeta),
          cpsGoogle: safeCps(Number(row.spend_google) || 0, sessionsGoogle),
          cpsTiktok: safeCps(Number(row.spend_tiktok) || 0, sessionsTiktok),
        };
      });

      // Spend aggregation for CPS cards — use platform-specific columns for accuracy
      const spendAgg: SpendAggregation = {
        spend: (currentKpi || []).reduce((s, r) => s + (Number(r.spend_facebook) || 0) + (Number(r.spend_google) || 0) + (Number(r.spend_tiktok) || 0), 0),
        compSpend: (compKpi || []).reduce((s, r) => s + (Number(r.spend_facebook) || 0) + (Number(r.spend_google) || 0) + (Number(r.spend_tiktok) || 0), 0),
        spendMeta: (currentKpi || []).reduce((s, r) => s + (Number(r.spend_facebook) || 0), 0),
        compSpendMeta: (compKpi || []).reduce((s, r) => s + (Number(r.spend_facebook) || 0), 0),
        spendGoogle: (currentKpi || []).reduce((s, r) => s + (Number(r.spend_google) || 0), 0),
        compSpendGoogle: (compKpi || []).reduce((s, r) => s + (Number(r.spend_google) || 0), 0),
        spendTiktok: (currentKpi || []).reduce((s, r) => s + (Number(r.spend_tiktok) || 0), 0),
        compSpendTiktok: (compKpi || []).reduce((s, r) => s + (Number(r.spend_tiktok) || 0), 0),
      };

      // Count paid orders from Wbuy for the current period
      const paidOrdersCount = (orders || []).filter(o => o.is_paid).length;

      // Funnel data - Use unique users per funnel step (not event counts)
      const funnel: FunnelData = {
        users: currentAgg.users || currentAgg.sessions,
        sessions: currentAgg.sessions,
        viewItem: currentAgg.usersViewItem,
        addToCart: currentAgg.usersAddToCart,
        checkout: currentAgg.usersBeginCheckout,
        purchase: paidOrdersCount,
      };

      // Channel distribution for pie chart - include all available channels
      const channelDistribution: ChannelDistribution[] = [
        { name: "Meta Ads", value: currentAgg.sessionsFacebook, color: "hsl(var(--channel-meta))" },
        { name: "Google Ads", value: currentAgg.sessionsGoogle, color: "hsl(var(--channel-google))" },
        { name: "Orgânico", value: currentAgg.sessionsOrganic, color: "hsl(var(--channel-organic))" },
        { name: "Direto", value: currentAgg.sessionsDirect, color: "hsl(var(--channel-direct))" },
        { name: "TikTok", value: currentAgg.sessionsTiktok, color: "hsl(var(--channel-tiktok))" },
        // New channels - show when data is available
        { name: "Social", value: sessionsSocial, color: "hsl(var(--channel-social))" },
        { name: "WhatsApp", value: sessionsWhatsapp, color: "hsl(var(--channel-whatsapp))" },
        { name: "Email", value: sessionsEmail, color: "hsl(var(--channel-email))" },
      ].filter(c => c.value > 0);

      // Add "Outros" for remaining sessions
      if (otherSessions > 0) {
        channelDistribution.push({ name: "Outros", value: otherSessions, color: "hsl(var(--muted-foreground))" });
      }

      // Monthly funnel data - always show last 6 months for comparison
      const now = new Date();
      const sixMonthsAgo = subMonths(startOfMonth(now), 5);
      const monthEnd = endOfMonth(now);
      const months = eachMonthOfInterval({ start: sixMonthsAgo, end: monthEnd });

      const { data: monthlyKpi } = await supabase
        .from("kpi_daily")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("date", format(sixMonthsAgo, "yyyy-MM-dd"))
        .lte("date", format(monthEnd, "yyyy-MM-dd"));

      // Fetch paid orders from Wbuy for purchases (last 6 months)
      const { data: monthlyOrders } = await supabase
        .from("ecommerce_orders")
        .select("order_date, is_paid")
        .eq("account_id", currentAccount.id)
        .eq("is_paid", true)
        .gte("order_date", format(sixMonthsAgo, "yyyy-MM-dd"))
        .lte("order_date", format(monthEnd, "yyyy-MM-dd"));

      // Aggregate purchases by month from Wbuy data
      const purchasesByMonth = new Map<string, number>();
      (monthlyOrders || []).forEach(order => {
        const monthStr = format(new Date(order.order_date), "yyyy-MM");
        purchasesByMonth.set(monthStr, (purchasesByMonth.get(monthStr) || 0) + 1);
      });

      const monthlyFunnel: MonthlyFunnelData[] = months.map(month => {
        const monthStr = format(month, "yyyy-MM");
        const monthData = (monthlyKpi || []).filter(r => r.date.startsWith(monthStr));
        
        const agg = monthData.reduce(
          (acc, row) => ({
            users: acc.users + (Number(row.users) || 0),
            usersViewItem: acc.usersViewItem + (Number((row as Record<string, unknown>).users_view_item) || 0),
            usersAddToCart: acc.usersAddToCart + (Number((row as Record<string, unknown>).users_add_to_cart) || 0),
            usersBeginCheckout: acc.usersBeginCheckout + (Number((row as Record<string, unknown>).users_begin_checkout) || 0),
          }),
          { users: 0, usersViewItem: 0, usersAddToCart: 0, usersBeginCheckout: 0 }
        );

        const purchaseFromWbuy = purchasesByMonth.get(monthStr) || 0;

        return {
          month: monthStr,
          monthLabel: format(month, "MMM/yy", { locale: ptBR }),
          users: agg.users,
          viewItem: agg.usersViewItem,
          addToCart: agg.usersAddToCart,
          checkout: agg.usersBeginCheckout,
          purchase: purchaseFromWbuy,
          userToCart: agg.users > 0 ? (agg.usersAddToCart / agg.users) * 100 : 0,
          cartToCheckout: agg.usersAddToCart > 0 ? (agg.usersBeginCheckout / agg.usersAddToCart) * 100 : 0,
          checkoutToPurchase: agg.usersBeginCheckout > 0 ? (purchaseFromWbuy / agg.usersBeginCheckout) * 100 : 0,
        };
      });

      // Fetch GA4 product-level data (view_item events) for product conversion table
      const { data: productKpi } = await supabase
        .from("kpi_daily_by_product")
        .select("item_id, item_name, view_item, add_to_cart, purchase, revenue")
        .eq("account_id", currentAccount.id)
        .gte("date", formatDate(startDate))
        .lte("date", formatDate(endDate));

      // Aggregate GA4 product views by item_name
      const ga4ProductViews = new Map<string, { views: number; name: string }>();
      (productKpi || []).forEach(row => {
        const name = (row.item_name || row.item_id || "").toLowerCase().trim();
        if (name) {
          const existing = ga4ProductViews.get(name) || { views: 0, name: row.item_name || row.item_id || "" };
          ga4ProductViews.set(name, {
            views: existing.views + (Number(row.view_item) || 0),
            name: existing.name || row.item_name || row.item_id || "",
          });
        }
      });

      // Product conversion (from orders) - Support both Wbuy (produtos) and other formats (itens)
      const productMap = new Map<string, { value: number; orders: number; products: number; name: string }>();
      (orders || []).filter(o => o.is_paid).forEach(order => {
        const rawData = order.raw_data as any;
        // Wbuy uses "produtos", Bagy uses "items", others may use "itens"
        const items = rawData?.produtos || rawData?.items || rawData?.itens || [];
        items.forEach((item: any) => {
          // Product name - Wbuy uses "produto", fallback to "nome"
          const name = item.produto || item.nome || item.name || "Produto Desconhecido";
          // Quantity - Wbuy uses "qtd"
          const qty = Number(item.qtd) || Number(item.quantidade) || 1;
          // Unit value
          const unitValue = Number(item.valor) || Number(item.preco) || 0;
          // Total value considering quantity
          const totalValue = Number(item.total) || (unitValue * qty);
          
          const existing = productMap.get(name) || { value: 0, orders: 0, products: 0, name };
          productMap.set(name, {
            value: existing.value + totalValue,
            orders: existing.orders + 1,
            products: existing.products + qty,
            name,
          });
        });
      });

      // Match GA4 views with Wbuy products (fuzzy matching by normalized name)
      const productConversion: ProductConversionItem[] = Array.from(productMap.entries())
        .map(([key, data]) => {
          // Try to find matching GA4 product views
          const normalizedKey = key.toLowerCase().trim();
          const ga4Match = ga4ProductViews.get(normalizedKey);
          const pageViews = ga4Match?.views ?? null;
          
          // Calculate conversion rate: (orders / views) * 100 - NOT products/views
          const conversionRate = pageViews && pageViews > 0 
            ? (data.orders / pageViews) * 100 
            : 0;

          return {
            productName: data.name,
            pageViews,
            paidValue: data.value,
            conversionRate,
            paidOrders: data.orders,
            paidProducts: data.products,
          };
        })
        .sort((a, b) => b.paidValue - a.paidValue)
        .slice(0, 100); // Increased limit for filtering

      // State conversion (from orders)
      const stateMap = new Map<string, number>();
      (orders || []).filter(o => o.is_paid).forEach(order => {
        const rawData = order.raw_data as any;
        const state = rawData?.cliente?.uf || rawData?.endereco?.uf || "(não informado)";
        stateMap.set(state, (stateMap.get(state) || 0) + 1);
      });

      // Fetch regional sessions from kpi_daily_by_region
      const { data: regionalKpi } = await supabase
        .from("kpi_daily_by_region")
        .select("region, sessions")
        .eq("account_id", currentAccount.id)
        .gte("date", formatDate(startDate))
        .lte("date", formatDate(endDate));

      // Map GA4 region names to Brazilian UF codes
      const regionToUF: Record<string, string> = {
        "state of sao paulo": "SP", "state of minas gerais": "MG", "state of rio de janeiro": "RJ",
        "state of bahia": "BA", "state of parana": "PR", "state of rio grande do sul": "RS",
        "state of pernambuco": "PE", "state of ceara": "CE", "state of para": "PA",
        "state of santa catarina": "SC", "state of maranhao": "MA", "state of goias": "GO",
        "state of amazonas": "AM", "state of espirito santo": "ES", "state of paraiba": "PB",
        "state of rio grande do norte": "RN", "state of mato grosso": "MT", "state of alagoas": "AL",
        "state of piaui": "PI", "state of mato grosso do sul": "MS", "state of sergipe": "SE",
        "state of rondonia": "RO", "state of tocantins": "TO", "state of acre": "AC",
        "state of amapa": "AP", "state of roraima": "RR", "federal district": "DF",
        // Direct UF codes
        "sp": "SP", "mg": "MG", "rj": "RJ", "ba": "BA", "pr": "PR", "rs": "RS",
        "pe": "PE", "ce": "CE", "pa": "PA", "sc": "SC", "ma": "MA", "go": "GO",
        "am": "AM", "es": "ES", "pb": "PB", "rn": "RN", "mt": "MT", "al": "AL",
        "pi": "PI", "ms": "MS", "se": "SE", "ro": "RO", "to": "TO", "ac": "AC",
        "ap": "AP", "rr": "RR", "df": "DF"
      };

      // Aggregate sessions by UF
      const sessionsByRegion = new Map<string, number>();
      (regionalKpi || []).forEach(row => {
        const regionLower = (row.region || "").toLowerCase().trim();
        const uf = regionToUF[regionLower] || row.region?.toUpperCase() || "";
        if (uf) {
          sessionsByRegion.set(uf, (sessionsByRegion.get(uf) || 0) + (Number(row.sessions) || 0));
        }
      });

      const stateConversion: StateConversionItem[] = Array.from(stateMap.entries())
        .map(([state, orderCount]) => {
          const stateUpper = state.toUpperCase();
          const sessions = sessionsByRegion.get(stateUpper) || null;
          const conversionRate = sessions && sessions > 0 ? (orderCount / sessions) * 100 : 0;
          return {
            state,
            conversionRate,
            sessions,
            orders: orderCount,
          };
        })
        .sort((a, b) => b.orders - a.orders);

      return {
        metrics,
        sessionsChart,
        sessionsByChannelChart,
        cpsByDayChart,
        funnel,
        monthlyFunnel,
        channelDistribution,
        productConversion,
        stateConversion,
        spendAgg,
      };
    },
    enabled: !!currentAccount?.id,
  });
}
