import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useOrg } from "@/contexts/OrgContext";
import { format, subDays, startOfMonth, endOfMonth, subMonths, differenceInHours, differenceInDays } from "date-fns";
import type { OrgPeriod } from "@/components/org/OrgPeriodFilter";

export type RiskStatus = "healthy" | "warning" | "critical";

export interface IntegrationInfo {
  provider: string;
  status: string | null;
  lastSyncAt: string | null;
  lastError: string | null;
}

export interface AccountRanking {
  id: string;
  name: string;
  platform: string | null;
  revenue: number;
  spend: number;
  roas: number;
  orders: number;
  ticket: number;
  prevRevenue: number;
  prevSpend: number;
  prevOrders: number;
  prevTicket: number;
  revenueChange: number | null;
  riskStatus: RiskStatus;
  hasIntegration: boolean;
  lastSyncAt: string | null;
  lastError: string | null;
  integrations: IntegrationInfo[];
}

export interface OrgTrendPoint {
  date: string;
  label: string;
  revenue: number;
  spend: number;
}

export interface OrgConsolidated {
  totalRevenue: number;
  totalSpend: number;
  totalOrders: number;
  avgTicket: number;
  avgRoas: number;
  prevTotalRevenue: number;
  prevTotalSpend: number;
  prevTotalOrders: number;
  prevAvgTicket: number;
  prevAvgRoas: number;
}

export interface OrgRankingData {
  accounts: AccountRanking[];
  trend: OrgTrendPoint[];
  consolidated: OrgConsolidated;
}

export function useOrgAccountsRanking(period: OrgPeriod = "30d", customRange?: { from?: Date; to?: Date }) {
  const { currentOrg } = useOrg();

  return useQuery({
    queryKey: ["org-accounts-ranking", currentOrg?.id, period, customRange?.from?.toISOString(), customRange?.to?.toISOString()],
    queryFn: async (): Promise<OrgRankingData> => {
      if (!currentOrg) return { accounts: [], trend: [], consolidated: emptyConsolidated() };

      // Fetch active accounts
      const { data: accounts, error: accError } = await supabase
        .from("ecommerce_accounts")
        .select("id, name, platform")
        .eq("org_id", currentOrg.id)
        .eq("is_active", true);

      if (accError) throw accError;
      if (!accounts || accounts.length === 0)
        return { accounts: [], trend: [], consolidated: emptyConsolidated() };

      const accountIds = accounts.map((a) => a.id);
      const today = new Date();

      // Calculate period dates
      const { currentStart, currentEnd, prevStart, prevEnd, trendDays } = getPeriodDates(today, period, customRange);

      // Fetch both periods in parallel
      const [currentKpiRes, prevKpiRes, integrationsRes] = await Promise.all([
        supabase
          .from("kpi_daily")
          .select("account_id, date, revenue, spend_facebook, spend_google, spend_tiktok, orders_paid, sessions")
          .in("account_id", accountIds)
          .gte("date", currentStart)
          .lte("date", currentEnd),
        supabase
          .from("kpi_daily")
          .select("account_id, revenue, spend_facebook, spend_google, spend_tiktok, orders_paid")
          .in("account_id", accountIds)
          .gte("date", prevStart)
          .lte("date", prevEnd),
        supabase
          .from("account_integrations")
          .select("account_id, last_sync_at, status, last_error, provider")
          .in("account_id", accountIds),
      ]);

      if (currentKpiRes.error) throw currentKpiRes.error;
      if (prevKpiRes.error) throw prevKpiRes.error;

      const kpiData = currentKpiRes.data || [];
      const prevKpiData = prevKpiRes.data || [];
      const integrations = integrationsRes.data || [];

      // Build per-account ranking
      const accountsRanking: AccountRanking[] = accounts.map((acc) => {
        // Current period
        const accKpi = kpiData.filter((k) => k.account_id === acc.id);
        const revenue = accKpi.reduce((s, k) => s + (k.revenue || 0), 0);
        const spend = accKpi.reduce((s, k) => s + (k.spend_facebook || 0) + (k.spend_google || 0) + (k.spend_tiktok || 0), 0);
        const orders = accKpi.reduce((s, k) => s + (k.orders_paid || 0), 0);
        const sessions = accKpi.reduce((s, k) => s + (Number(k.sessions || 0)), 0);
        const roas = spend > 0 ? revenue / spend : 0;
        const ticket = orders > 0 ? revenue / orders : 0;

        // Previous period
        const prevKpi = prevKpiData.filter((k) => k.account_id === acc.id);
        const prevRevenue = prevKpi.reduce((s, k) => s + (k.revenue || 0), 0);
        const prevSpend = prevKpi.reduce((s, k) => s + (k.spend_facebook || 0) + (k.spend_google || 0) + (k.spend_tiktok || 0), 0);
        const prevOrders = prevKpi.reduce((s, k) => s + (k.orders_paid || 0), 0);
        const prevTicket = prevOrders > 0 ? prevRevenue / prevOrders : 0;

        const revenueChange =
          prevRevenue > 0 ? ((revenue - prevRevenue) / prevRevenue) * 100 : null;

        // Integrations
        const accIntegrations = integrations.filter((i) => i.account_id === acc.id);
        const hasIntegration = accIntegrations.length > 0;
        const lastSyncAt =
          accIntegrations
            .map((i) => i.last_sync_at)
            .filter(Boolean)
            .sort()
            .reverse()[0] || null;
        const lastError =
          accIntegrations.find((i) => i.last_error)?.last_error || null;

        const integrationInfos: IntegrationInfo[] = accIntegrations.map((i) => ({
          provider: i.provider,
          status: i.status,
          lastSyncAt: i.last_sync_at,
          lastError: i.last_error,
        }));

        // Risk status
        const riskStatus = calculateRiskStatus(
          revenue,
          revenueChange,
          roas,
          spend,
          orders,
          lastSyncAt
        );

        return {
          id: acc.id,
          name: acc.name,
          platform: acc.platform,
          revenue,
          spend,
          roas,
          orders,
          ticket,
          prevRevenue,
          prevSpend,
          prevOrders,
          prevTicket,
          revenueChange,
          riskStatus,
          hasIntegration,
          lastSyncAt,
          lastError,
          integrations: integrationInfos,
        };
      });

      accountsRanking.sort((a, b) => b.revenue - a.revenue);

      // Build daily trend
      const trendMap = new Map<string, { revenue: number; spend: number }>();
      for (let i = 0; i < trendDays; i++) {
        const d = format(subDays(new Date(currentEnd + "T12:00:00"), trendDays - 1 - i), "yyyy-MM-dd");
        trendMap.set(d, { revenue: 0, spend: 0 });
      }
      for (const k of kpiData) {
        const entry = trendMap.get(k.date);
        if (entry) {
          entry.revenue += k.revenue || 0;
          entry.spend += (k.spend_facebook || 0) + (k.spend_google || 0) + (k.spend_tiktok || 0);
        }
      }
      const trend: OrgTrendPoint[] = Array.from(trendMap.entries()).map(([date, vals]) => ({
        date,
        label: format(new Date(date + "T12:00:00"), "dd/MM"),
        revenue: vals.revenue,
        spend: vals.spend,
      }));

      // Consolidated
      const totalRevenue = accountsRanking.reduce((s, a) => s + a.revenue, 0);
      const totalSpend = accountsRanking.reduce((s, a) => s + a.spend, 0);
      const totalOrders = accountsRanking.reduce((s, a) => s + a.orders, 0);
      const prevTotalRevenue = accountsRanking.reduce((s, a) => s + a.prevRevenue, 0);
      const prevTotalSpend = accountsRanking.reduce((s, a) => s + a.prevSpend, 0);
      const prevTotalOrders = accountsRanking.reduce((s, a) => s + a.prevOrders, 0);

      const consolidated: OrgConsolidated = {
        totalRevenue,
        totalSpend,
        totalOrders,
        avgTicket: totalOrders > 0 ? totalRevenue / totalOrders : 0,
        avgRoas: totalSpend > 0 ? totalRevenue / totalSpend : 0,
        prevTotalRevenue,
        prevTotalSpend,
        prevTotalOrders,
        prevAvgTicket: prevTotalOrders > 0 ? prevTotalRevenue / prevTotalOrders : 0,
        prevAvgRoas: prevTotalSpend > 0 ? prevTotalRevenue / prevTotalSpend : 0,
      };

      return { accounts: accountsRanking, trend, consolidated };
    },
    enabled: !!currentOrg,
    staleTime: 60000,
  });
}

function calculateRiskStatus(
  revenue: number,
  revenueChange: number | null,
  roas: number,
  spend: number,
  orders: number,
  lastSyncAt: string | null
): RiskStatus {
  let score = 0;

  // Revenue drop > 20%
  if (revenueChange !== null && revenueChange < -20) score += 2;
  else if (revenueChange !== null && revenueChange < -10) score += 1;

  // ROAS below 1.0 (losing money on ads)
  if (spend > 0 && roas < 1.0) score += 2;

  // No orders in period
  if (orders === 0 && revenue === 0) score += 1;

  // Sync stale > 24h
  if (lastSyncAt) {
    const hoursSinceSync = differenceInHours(new Date(), new Date(lastSyncAt));
    if (hoursSinceSync > 24) score += 1;
  }

  if (score >= 3) return "critical";
  if (score >= 1) return "warning";
  return "healthy";
}

function emptyConsolidated(): OrgConsolidated {
  return {
    totalRevenue: 0,
    totalSpend: 0,
    totalOrders: 0,
    avgTicket: 0,
    avgRoas: 0,
    prevTotalRevenue: 0,
    prevTotalSpend: 0,
    prevTotalOrders: 0,
    prevAvgTicket: 0,
    prevAvgRoas: 0,
  };
}

function getPeriodDates(today: Date, period: OrgPeriod, customRange?: { from?: Date; to?: Date }) {
  let currentStart: string;
  let currentEnd: string;
  let prevStart: string;
  let prevEnd: string;
  let trendDays: number;

  switch (period) {
    case "custom": {
      if (customRange?.from && customRange?.to) {
        currentStart = format(customRange.from, "yyyy-MM-dd");
        currentEnd = format(customRange.to, "yyyy-MM-dd");
        const span = differenceInDays(customRange.to, customRange.from) + 1;
        prevStart = format(subDays(customRange.from, span), "yyyy-MM-dd");
        prevEnd = format(subDays(customRange.from, 1), "yyyy-MM-dd");
        trendDays = span;
      } else {
        // Fallback to 30d
        currentStart = format(subDays(today, 29), "yyyy-MM-dd");
        currentEnd = format(today, "yyyy-MM-dd");
        prevStart = format(subDays(today, 59), "yyyy-MM-dd");
        prevEnd = format(subDays(today, 30), "yyyy-MM-dd");
        trendDays = 30;
      }
      break;
    }
    case "7d": {
      currentStart = format(subDays(today, 6), "yyyy-MM-dd");
      currentEnd = format(today, "yyyy-MM-dd");
      prevStart = format(subDays(today, 13), "yyyy-MM-dd");
      prevEnd = format(subDays(today, 7), "yyyy-MM-dd");
      trendDays = 7;
      break;
    }
    case "mtd": {
      const monthStart = startOfMonth(today);
      currentStart = format(monthStart, "yyyy-MM-dd");
      currentEnd = format(today, "yyyy-MM-dd");
      const prevMonthStart = startOfMonth(subMonths(today, 1));
      const dayOfMonth = today.getDate();
      const prevMonthSameDay = new Date(prevMonthStart);
      prevMonthSameDay.setDate(Math.min(dayOfMonth, endOfMonth(subMonths(today, 1)).getDate()));
      prevStart = format(prevMonthStart, "yyyy-MM-dd");
      prevEnd = format(prevMonthSameDay, "yyyy-MM-dd");
      trendDays = differenceInDays(today, monthStart) + 1;
      break;
    }
    case "last_month": {
      const lastMonthStart = startOfMonth(subMonths(today, 1));
      const lastMonthEnd = endOfMonth(subMonths(today, 1));
      currentStart = format(lastMonthStart, "yyyy-MM-dd");
      currentEnd = format(lastMonthEnd, "yyyy-MM-dd");
      const twoMonthsStart = startOfMonth(subMonths(today, 2));
      const twoMonthsEnd = endOfMonth(subMonths(today, 2));
      prevStart = format(twoMonthsStart, "yyyy-MM-dd");
      prevEnd = format(twoMonthsEnd, "yyyy-MM-dd");
      trendDays = differenceInDays(lastMonthEnd, lastMonthStart) + 1;
      break;
    }
    case "today": {
      const todayStr = format(today, "yyyy-MM-dd");
      currentStart = todayStr;
      currentEnd = todayStr;
      prevStart = format(subDays(today, 1), "yyyy-MM-dd");
      prevEnd = format(subDays(today, 1), "yyyy-MM-dd");
      trendDays = 1;
      break;
    }
    case "yesterday": {
      const y = subDays(today, 1);
      currentStart = format(y, "yyyy-MM-dd");
      currentEnd = format(y, "yyyy-MM-dd");
      prevStart = format(subDays(today, 2), "yyyy-MM-dd");
      prevEnd = format(subDays(today, 2), "yyyy-MM-dd");
      trendDays = 1;
      break;
    }
    case "3m": {
      currentStart = format(subDays(today, 89), "yyyy-MM-dd");
      currentEnd = format(today, "yyyy-MM-dd");
      prevStart = format(subDays(today, 179), "yyyy-MM-dd");
      prevEnd = format(subDays(today, 90), "yyyy-MM-dd");
      trendDays = 90;
      break;
    }
    case "ytd": {
      const yearStart = new Date(today.getFullYear(), 0, 1);
      currentStart = format(yearStart, "yyyy-MM-dd");
      currentEnd = format(today, "yyyy-MM-dd");
      const prevYearStart = new Date(today.getFullYear() - 1, 0, 1);
      const prevYearSameDay = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate());
      prevStart = format(prevYearStart, "yyyy-MM-dd");
      prevEnd = format(prevYearSameDay, "yyyy-MM-dd");
      trendDays = differenceInDays(today, yearStart) + 1;
      break;
    }
    case "30d":
    default: {
      currentStart = format(subDays(today, 29), "yyyy-MM-dd");
      currentEnd = format(today, "yyyy-MM-dd");
      prevStart = format(subDays(today, 59), "yyyy-MM-dd");
      prevEnd = format(subDays(today, 30), "yyyy-MM-dd");
      trendDays = 30;
      break;
    }
  }

  return { currentStart, currentEnd, prevStart, prevEnd, trendDays };
}
