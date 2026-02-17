import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { toast } from "sonner";
import { getDaysInMonth } from "date-fns";

export interface DailyKPI {
  id?: string;
  account_id: string;
  date: string;
  revenue: number;
  spend: number;
  sessions: number;
  orders_paid: number;
  orders_approved: number;
  // Derived metrics
  roas: number | null;
  cps: number | null;
  conv_rate: number | null;
  approval_rate: number | null;
  ticket: number | null;
  // Channel-specific metrics
  spend_facebook: number;
  spend_google: number;
  spend_tiktok: number;
  sessions_facebook: number;
  sessions_google: number;
  sessions_tiktok: number;
  sessions_organic: number;
  // Funnel metrics
  alcance: number;
  ctr: number | null;
  view_page: number;
  add_to_cart: number;
  initiate_checkout: number;
  purchase: number;
  conversoes_meta: number;
  conversoes_google: number;
  // Calculated channel metrics
  sessions_media: number;
  cps_facebook: number | null;
  cps_google: number | null;
  cps_tiktok: number | null;
  cps_media: number | null;
  pct_sessions_media: number | null;
  // Integration metadata
  revenue_captured: number;
  revenue_products?: number;
  orders_captured?: number;
  orders_invoiced?: number;
}

export interface DailyStats {
  avg: number;
  max: number;
  min: number;
  stdDev: number;
}

export interface WeeklyMetrics {
  week: number;
  label: string;
  revenue: number;
  spend: number;
  orders: number;
  sessions: number;
  roas: number | null;
  convRate: number | null;
  daysWithData: number;
}

// Validation helper: clamp value to valid range
function validateMetric(value: number | null, min: number, max: number): number | null {
  if (value === null || !isFinite(value)) return null;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function calculateDerivedMetrics(data: Partial<DailyKPI>): Partial<DailyKPI> {
  const revenue = Math.max(0, data.revenue || 0);
  const spend = Math.max(0, data.spend || 0);
  const sessions = Math.max(0, data.sessions || 0);
  const orders_paid = Math.max(0, data.orders_paid || 0);
  const orders_approved = Math.max(0, data.orders_approved || 0);
  
  // Channel metrics (ensure non-negative)
  const spend_facebook = Math.max(0, data.spend_facebook || 0);
  const spend_google = Math.max(0, data.spend_google || 0);
  const spend_tiktok = Math.max(0, data.spend_tiktok || 0);
  const sessions_facebook = Math.max(0, data.sessions_facebook || 0);
  const sessions_google = Math.max(0, data.sessions_google || 0);
  const sessions_tiktok = Math.max(0, data.sessions_tiktok || 0);
  
  // Calculate media totals (including TikTok)
  const sessions_media = sessions_facebook + sessions_google + sessions_tiktok;
  const spend_media = spend_facebook + spend_google + spend_tiktok;
  
  // Calculate CPS by channel (validated: min 0, no upper cap)
  const cps_facebook = sessions_facebook > 0 ? validateMetric(spend_facebook / sessions_facebook, 0, Infinity) : null;
  const cps_google = sessions_google > 0 ? validateMetric(spend_google / sessions_google, 0, Infinity) : null;
  const cps_tiktok = sessions_tiktok > 0 ? validateMetric(spend_tiktok / sessions_tiktok, 0, Infinity) : null;
  const cps_media = sessions_media > 0 ? validateMetric(spend_media / sessions_media, 0, Infinity) : null;
  
  // Calculate % sessions from media (validated: 0-100%)
  const pct_sessions_media = sessions > 0 
    ? validateMetric((sessions_media / sessions) * 100, 0, 100) 
    : null;

  // Calculate and validate derived metrics:
  // - ROAS: min 0, no upper cap (can be very high with low spend)
  // - CPS: min 0, no upper cap
  // - Conv Rate: 0-100% (cannot exceed 100% - more orders than sessions is invalid)
  // - Approval Rate: 0-100%
  // - Ticket: min 0, no upper cap
  const rawConvRate = sessions > 0 ? (orders_paid / sessions) * 100 : null;
  const rawApprovalRate = orders_paid > 0 ? (orders_approved / orders_paid) * 100 : null;

  return {
    ...data,
    roas: spend > 0 ? validateMetric(revenue / spend, 0, Infinity) : null,
    cps: sessions > 0 ? validateMetric(spend / sessions, 0, Infinity) : null,
    conv_rate: validateMetric(rawConvRate, 0, 100), // Cap at 100%
    approval_rate: validateMetric(rawApprovalRate, 0, 100), // Cap at 100%
    ticket: orders_approved > 0 ? validateMetric(revenue / orders_approved, 0, Infinity) : null,
    sessions_media,
    cps_facebook,
    cps_google,
    cps_tiktok,
    cps_media,
    pct_sessions_media,
  };
}

export function calculateFieldStats(days: DailyKPI[], field: keyof DailyKPI): DailyStats {
  const values = days
    .map((d) => d[field])
    .filter((v): v is number => typeof v === "number" && v > 0);
  
  if (values.length === 0) {
    return { avg: 0, max: 0, min: 0, stdDev: 0 };
  }
  
  const sum = values.reduce((a, b) => a + b, 0);
  const avg = sum / values.length;
  const max = Math.max(...values);
  const min = Math.min(...values);
  
  const squareDiffs = values.map((v) => Math.pow(v - avg, 2));
  const avgSquareDiff = squareDiffs.reduce((a, b) => a + b, 0) / values.length;
  const stdDev = Math.sqrt(avgSquareDiff);
  
  return { avg, max, min, stdDev };
}

function getEmptyDailyKPI(accountId: string, dateStr: string): DailyKPI {
  return {
    account_id: accountId,
    date: dateStr,
    revenue: 0,
    spend: 0,
    sessions: 0,
    orders_paid: 0,
    orders_approved: 0,
    roas: null,
    cps: null,
    conv_rate: null,
    approval_rate: null,
    ticket: null,
    spend_facebook: 0,
    spend_google: 0,
    spend_tiktok: 0,
    sessions_facebook: 0,
    sessions_google: 0,
    sessions_tiktok: 0,
    sessions_organic: 0,
    alcance: 0,
    ctr: null,
    view_page: 0,
    add_to_cart: 0,
    initiate_checkout: 0,
    purchase: 0,
    conversoes_meta: 0,
    conversoes_google: 0,
    sessions_media: 0,
    cps_facebook: null,
    cps_google: null,
    cps_tiktok: null,
    cps_media: null,
    pct_sessions_media: null,
    revenue_captured: 0,
  };
}

export function useDailyData(year: number, month: number) {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();

  const daysInMonth = getDaysInMonth(new Date(year, month - 1));
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;

  const query = useQuery({
    queryKey: ["daily-kpi", currentAccount?.id, year, month],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("kpi_daily")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate)
        .lte("date", endDate)
        .order("date");

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
  });

  const mutation = useMutation({
    mutationFn: async (kpi: Partial<DailyKPI>) => {
      if (!currentAccount?.id) throw new Error("Conta não selecionada");

      const calculated = calculateDerivedMetrics(kpi);

      const payload = {
        account_id: currentAccount.id,
        date: kpi.date,
        revenue: kpi.revenue || 0,
        spend: kpi.spend || 0,
        sessions: kpi.sessions || 0,
        orders_paid: kpi.orders_paid || 0,
        orders_approved: kpi.orders_approved || 0,
        roas: calculated.roas,
        cps: calculated.cps,
        conv_rate: calculated.conv_rate,
        approval_rate: calculated.approval_rate,
        ticket: calculated.ticket,
        // Channel fields
        spend_facebook: kpi.spend_facebook || 0,
        spend_google: kpi.spend_google || 0,
        sessions_facebook: kpi.sessions_facebook || 0,
        sessions_google: kpi.sessions_google || 0,
        sessions_organic: kpi.sessions_organic || 0,
        // Funnel fields
        alcance: kpi.alcance || 0,
        ctr: kpi.ctr || 0,
        view_page: kpi.view_page || 0,
        add_to_cart: kpi.add_to_cart || 0,
        initiate_checkout: kpi.initiate_checkout || 0,
        purchase: kpi.purchase || 0,
        conversoes_meta: kpi.conversoes_meta || 0,
        conversoes_google: kpi.conversoes_google || 0,
      };

      const { data, error } = await supabase
        .from("kpi_daily")
        .upsert(payload, { onConflict: "account_id,date" })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["daily-kpi", currentAccount?.id, year, month] });
    },
    onError: (error) => {
      toast.error("Erro ao salvar dados: " + error.message);
    },
  });

  // Generate all days of the month with data or empty
  const allDays: DailyKPI[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const existing = query.data?.find((d) => d.date === dateStr);
    
    if (existing) {
      const spend_facebook = Number(existing.spend_facebook) || 0;
      const spend_google = Number(existing.spend_google) || 0;
      const spend_tiktok = Number((existing as any).spend_tiktok) || 0;
      
      // Auto-calculate spend as sum of Facebook + Google + TikTok
      const autoSpend = spend_facebook + spend_google + spend_tiktok;
      
      // Apply calculated fields to existing data
      const withCalculated = calculateDerivedMetrics({
        ...existing,
        // Use auto-calculated spend from channels
        spend: autoSpend,
        spend_facebook,
        spend_google,
        spend_tiktok,
        sessions_facebook: Number(existing.sessions_facebook) || 0,
        sessions_google: Number(existing.sessions_google) || 0,
        sessions_tiktok: Number((existing as any).sessions_tiktok) || 0,
        sessions_organic: Number(existing.sessions_organic) || 0,
        alcance: Number(existing.alcance) || 0,
        ctr: Number(existing.ctr) || 0,
        view_page: Number(existing.view_page) || 0,
        add_to_cart: Number(existing.add_to_cart) || 0,
        initiate_checkout: Number(existing.initiate_checkout) || 0,
        purchase: Number(existing.purchase) || 0,
        conversoes_meta: Number(existing.conversoes_meta) || 0,
        conversoes_google: Number(existing.conversoes_google) || 0,
        // Keep integration metadata for sync indicator
        revenue_captured: Number(existing.revenue_captured) || Number(existing.revenue) || 0,
        revenue_products: Number((existing as any).revenue_products) || 0,
        orders_captured: Number((existing as any).orders_captured) || 0,
        orders_invoiced: Number((existing as any).orders_invoiced) || 0,
      });
      allDays.push(withCalculated as DailyKPI);
    } else {
      allDays.push(getEmptyDailyKPI(currentAccount?.id || "", dateStr));
    }
  }

  // Calculate MTD totals
  const mtdTotals = {
    revenue: allDays.reduce((sum, d) => sum + (d.revenue || 0), 0),
    revenue_captured: allDays.reduce((sum, d) => sum + (d.revenue_captured || 0), 0),
    spend: allDays.reduce((sum, d) => sum + (d.spend || 0), 0),
    sessions: allDays.reduce((sum, d) => sum + (d.sessions || 0), 0),
    orders_paid: allDays.reduce((sum, d) => sum + (d.orders_paid || 0), 0),
    // Use orders_captured as primary source (from Wbuy integration), fallback to orders_paid
    orders_approved: allDays.reduce((sum, d) => {
      return sum + (d.orders_captured || d.orders_paid || d.orders_approved || 0);
    }, 0),
    spend_facebook: allDays.reduce((sum, d) => sum + (d.spend_facebook || 0), 0),
    spend_google: allDays.reduce((sum, d) => sum + (d.spend_google || 0), 0),
    spend_tiktok: allDays.reduce((sum, d) => sum + (d.spend_tiktok || 0), 0),
    sessions_facebook: allDays.reduce((sum, d) => sum + (d.sessions_facebook || 0), 0),
    sessions_google: allDays.reduce((sum, d) => sum + (d.sessions_google || 0), 0),
    sessions_tiktok: allDays.reduce((sum, d) => sum + (d.sessions_tiktok || 0), 0),
    sessions_organic: allDays.reduce((sum, d) => sum + (d.sessions_organic || 0), 0),
  };

  // Calculate sessions_media (sum of all paid channels) and cps_media
  const sessions_media = mtdTotals.sessions_facebook + mtdTotals.sessions_google + mtdTotals.sessions_tiktok;
  const spend_media = mtdTotals.spend_facebook + mtdTotals.spend_google + mtdTotals.spend_tiktok;
  const cps_media = sessions_media > 0 ? spend_media / sessions_media : null;

  const mtdDerived = calculateDerivedMetrics(mtdTotals);

  // Calculate statistics for key metrics
  const stats = {
    revenue: calculateFieldStats(allDays, "revenue"),
    spend: calculateFieldStats(allDays, "spend"),
    sessions: calculateFieldStats(allDays, "sessions"),
    orders_paid: calculateFieldStats(allDays, "orders_paid"),
    roas: calculateFieldStats(allDays, "roas"),
    conv_rate: calculateFieldStats(allDays, "conv_rate"),
    ticket: calculateFieldStats(allDays, "ticket"),
    cps: calculateFieldStats(allDays, "cps"),
  };

  // Calculate weekly metrics using Fixed Weeks rule: W1(1-7), W2(8-14), W3(15-21), W4(22+)
  const getFixedWeek = (dayOfMonth: number): number => {
    if (dayOfMonth <= 7) return 1;
    if (dayOfMonth <= 14) return 2;
    if (dayOfMonth <= 21) return 3;
    return 4;
  };

  const weeklyMetrics: WeeklyMetrics[] = [1, 2, 3, 4]
    .map((week) => {
      const weekDays = allDays.filter((d) => {
        // Parse day directly from date string to avoid timezone issues
        const dayOfMonth = parseInt(d.date.split("-")[2], 10);
        return getFixedWeek(dayOfMonth) === week;
      });

      const daysWithData = weekDays.filter((d) => d.revenue > 0 || d.spend > 0 || d.sessions > 0).length;
      const revenue = weekDays.reduce((sum, d) => sum + (d.revenue || 0), 0);
      const spend = weekDays.reduce((sum, d) => sum + (d.spend || 0), 0);
      const orders = weekDays.reduce((sum, d) => sum + (d.orders_captured || d.orders_paid || 0), 0);
      const sessions = weekDays.reduce((sum, d) => sum + (d.sessions || 0), 0);

      return {
        week,
        label: `W${week}`,
        revenue,
        spend,
        orders,
        sessions,
        roas: spend > 0 ? revenue / spend : null,
        convRate: sessions > 0 ? (orders / sessions) * 100 : null,
        daysWithData,
      };
    })
    .filter((w) => w.daysWithData > 0);

  return {
    ...query,
    allDays,
    mtdTotals: { ...mtdTotals, ...mtdDerived, sessions_media, cps_media },
    stats,
    weeklyMetrics,
    saveDay: mutation.mutate,
    isSaving: mutation.isPending,
  };
}
