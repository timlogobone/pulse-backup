import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useOrg } from "@/contexts/OrgContext";
import { format, subDays, subMonths, startOfMonth, endOfMonth, differenceInDays, getISOWeek } from "date-fns";
import type { OrgPeriod } from "@/components/org/OrgPeriodFilter";

export interface ChannelShare {
  accountId: string;
  accountName: string;
  metaSpend: number;
  googleSpend: number;
  tiktokSpend: number;
  totalSpend: number;
  metaPct: number;
  googlePct: number;
  tiktokPct: number;
}

export interface WeeklyHeatCell {
  accountName: string;
  accountId: string;
  weekLabel: string;
  weekIndex: number;
  revenue: number;
  orders: number;
  ticket: number;
  revenueChange: number | null;
}

export interface GrowthRateEntry {
  accountId: string;
  accountName: string;
  currentRevenue: number;
  prevRevenue: number;
  growthPct: number | null;
  acceleration: number | null; // change in growth rate
}

export interface EfficiencyEntry {
  accountId: string;
  accountName: string;
  cac: number | null;
  avgLtv: number | null;
  ltvCacRatio: number | null;
  margin: number | null; // (revenue - spend) / revenue
  cps: number | null;
}

export interface OrgStrategicData {
  channelShares: ChannelShare[];
  weeklyHeatmap: WeeklyHeatCell[];
  growthRates: GrowthRateEntry[];
  efficiency: EfficiencyEntry[];
  totals: {
    metaSpend: number;
    googleSpend: number;
    tiktokSpend: number;
    orgRoas: number;
  };
}

export function useOrgStrategicMetrics(period: OrgPeriod = "30d", customRange?: { from?: Date; to?: Date }) {
  const { currentOrg } = useOrg();

  return useQuery({
    queryKey: ["org-strategic-metrics", currentOrg?.id, period, customRange?.from?.toISOString(), customRange?.to?.toISOString()],
    queryFn: async (): Promise<OrgStrategicData> => {
      if (!currentOrg) return emptyData();

      const { data: accounts } = await supabase
        .from("ecommerce_accounts")
        .select("id, name")
        .eq("org_id", currentOrg.id)
        .eq("is_active", true);

      if (!accounts?.length) return emptyData();

      const accountIds = accounts.map((a) => a.id);
      const accountMap = new Map(accounts.map((a) => [a.id, a.name]));
      const today = new Date();
      const { currentStart, currentEnd, prevStart, prevEnd } = getPeriodDates(today, period, customRange);

      // Fetch current + previous period data, plus customer LTV data
      const [currentRes, prevRes, prev2Res, ltvRes] = await Promise.all([
        supabase
          .from("kpi_daily")
          .select("account_id, date, revenue, spend_facebook, spend_google, spend_tiktok, orders_paid, sessions")
          .in("account_id", accountIds)
          .gte("date", currentStart)
          .lte("date", currentEnd),
        supabase
          .from("kpi_daily")
          .select("account_id, revenue, spend, orders_paid")
          .in("account_id", accountIds)
          .gte("date", prevStart)
          .lte("date", prevEnd),
        // For acceleration: need the period before previous
        supabase
          .from("kpi_daily")
          .select("account_id, revenue")
          .in("account_id", accountIds)
          .gte("date", format(subDays(new Date(prevStart + "T12:00:00"), getDaySpan(period)), "yyyy-MM-dd"))
          .lte("date", format(subDays(new Date(prevStart + "T12:00:00"), 1), "yyyy-MM-dd")),
        // Aggregate LTV per account using a raw query approach
        // Fetch count and sum per account to avoid 1000-row limit
        Promise.all(
          accountIds.map((accId) =>
            supabase
              .from("customer_rfv_summary")
              .select("account_id", { count: "exact", head: true })
              .eq("account_id", accId)
              .then(async (countRes) => {
                const count = countRes.count || 0;
                if (count === 0) return { account_id: accId, avg_ltv: null, customer_count: 0 };
                // Get sum of total_revenue - fetch in pages if needed
                let totalRevenue = 0;
                let page = 0;
                const pageSize = 1000;
                while (page * pageSize < count) {
                  const { data } = await supabase
                    .from("customer_rfv_summary")
                    .select("total_revenue")
                    .eq("account_id", accId)
                    .range(page * pageSize, (page + 1) * pageSize - 1);
                  if (data) totalRevenue += data.reduce((s, c) => s + (c.total_revenue || 0), 0);
                  page++;
                }
                return { account_id: accId, avg_ltv: totalRevenue / count, customer_count: count };
              })
          )
        ),
      ]);

      const kpi = currentRes.data || [];
      const prevKpi = prevRes.data || [];
      const prev2Kpi = prev2Res.data || [];
      const ltvData = ltvRes; // Already an array of {account_id, avg_ltv, customer_count}

      // === Channel Share ===
      const channelShares: ChannelShare[] = accounts.map((acc) => {
        const rows = kpi.filter((k) => k.account_id === acc.id);
        const metaSpend = rows.reduce((s, k) => s + (k.spend_facebook || 0), 0);
        const googleSpend = rows.reduce((s, k) => s + (k.spend_google || 0), 0);
        const tiktokSpend = rows.reduce((s, k) => s + (k.spend_tiktok || 0), 0);
        const totalSpend = metaSpend + googleSpend + tiktokSpend;
        return {
          accountId: acc.id,
          accountName: acc.name,
          metaSpend, googleSpend, tiktokSpend, totalSpend,
          metaPct: totalSpend > 0 ? (metaSpend / totalSpend) * 100 : 0,
          googlePct: totalSpend > 0 ? (googleSpend / totalSpend) * 100 : 0,
          tiktokPct: totalSpend > 0 ? (tiktokSpend / totalSpend) * 100 : 0,
        };
      }).filter((c) => c.totalSpend > 0);

      const totalOrgRevenue = kpi.reduce((s, k) => s + (k.revenue || 0), 0);
      const metaTotal = channelShares.reduce((s, c) => s + c.metaSpend, 0);
      const googleTotal = channelShares.reduce((s, c) => s + c.googleSpend, 0);
      const tiktokTotal = channelShares.reduce((s, c) => s + c.tiktokSpend, 0);
      const totalOrgSpend = metaTotal + googleTotal + tiktokTotal;
      const totals = {
        metaSpend: metaTotal,
        googleSpend: googleTotal,
        tiktokSpend: tiktokTotal,
        orgRoas: totalOrgSpend > 0 ? totalOrgRevenue / totalOrgSpend : 0,
      };

      // === Weekly Heatmap ===
      const weeklyHeatmap = buildWeeklyHeatmap(kpi, accountMap, currentStart, currentEnd);

      // === Growth Rate ===
      const growthRates: GrowthRateEntry[] = accounts.map((acc) => {
        const curr = kpi.filter((k) => k.account_id === acc.id).reduce((s, k) => s + (k.revenue || 0), 0);
        const prev = prevKpi.filter((k) => k.account_id === acc.id).reduce((s, k) => s + (k.revenue || 0), 0);
        const prev2 = prev2Kpi.filter((k) => k.account_id === acc.id).reduce((s, k) => s + (k.revenue || 0), 0);

        const growthPct = prev > 0 ? ((curr - prev) / prev) * 100 : null;
        const prevGrowthPct = prev2 > 0 ? ((prev - prev2) / prev2) * 100 : null;
        const acceleration = growthPct !== null && prevGrowthPct !== null ? growthPct - prevGrowthPct : null;

        return { accountId: acc.id, accountName: acc.name, currentRevenue: curr, prevRevenue: prev, growthPct, acceleration };
      }).filter((g) => g.currentRevenue > 0 || g.prevRevenue > 0);

      growthRates.sort((a, b) => (b.growthPct ?? -999) - (a.growthPct ?? -999));

      // === Efficiency ===
      const efficiency: EfficiencyEntry[] = accounts.map((acc) => {
        const rows = kpi.filter((k) => k.account_id === acc.id);
        const revenue = rows.reduce((s, k) => s + (k.revenue || 0), 0);
        const spend = rows.reduce((s, k) => s + (k.spend_facebook || 0) + (k.spend_google || 0) + (k.spend_tiktok || 0), 0);
        const orders = rows.reduce((s, k) => s + (k.orders_paid || 0), 0);
        const sessions = rows.reduce((s, k) => s + (Number(k.sessions || 0)), 0);

        // CAC = Investimento / Pedidos pagos
        const cac = orders > 0 && spend > 0 ? spend / orders : null;
        const cps = sessions > 0 && spend > 0 ? spend / sessions : null;

        // LTV médio (pre-aggregated to avoid 1000-row limit)
        const ltvEntry = ltvData.find((c) => c.account_id === acc.id);
        const avgLtv = ltvEntry?.avg_ltv ?? null;

        const ltvCacRatio = avgLtv !== null && cac !== null && cac > 0 ? avgLtv / cac : null;

        // Margem Mídia = % do faturamento investido em mídia (spend / revenue)
        const margin = revenue > 0 && spend > 0 ? (spend / revenue) * 100 : null;

        return { accountId: acc.id, accountName: acc.name, cac, avgLtv, ltvCacRatio, margin, cps };
      }).filter((e) => e.cac !== null || e.margin !== null);

      return { channelShares, weeklyHeatmap, growthRates, efficiency, totals };
    },
    enabled: !!currentOrg,
    staleTime: 60000,
  });
}

function buildWeeklyHeatmap(
  kpi: any[],
  accountMap: Map<string, string>,
  startDate: string,
  endDate: string
): WeeklyHeatCell[] {
  const weekMap = new Map<string, Map<number, { revenue: number; orders: number }>>();
  const weekLabels = new Map<number, string>();

  for (const k of kpi) {
    const d = new Date(k.date + "T12:00:00");
    const week = getISOWeek(d);
    const key = k.account_id;

    if (!weekMap.has(key)) weekMap.set(key, new Map());
    const accWeeks = weekMap.get(key)!;
    const existing = accWeeks.get(week) || { revenue: 0, orders: 0 };
    existing.revenue += k.revenue || 0;
    existing.orders += k.orders_paid || 0;
    accWeeks.set(week, existing);

    if (!weekLabels.has(week)) weekLabels.set(week, `S${week}`);
  }

  const sortedWeeks = Array.from(weekLabels.keys()).sort((a, b) => a - b);
  const cells: WeeklyHeatCell[] = [];

  for (const [accountId, weeks] of weekMap.entries()) {
    for (let i = 0; i < sortedWeeks.length; i++) {
      const week = sortedWeeks[i];
      const data = weeks.get(week) || { revenue: 0, orders: 0 };
      const prevData = i > 0 ? (weeks.get(sortedWeeks[i - 1]) || { revenue: 0, orders: 0 }) : null;
      const revenueChange = prevData !== null && prevData.revenue > 0
        ? ((data.revenue - prevData.revenue) / prevData.revenue) * 100
        : null;

      cells.push({
        accountId,
        accountName: accountMap.get(accountId) || "",
        weekLabel: weekLabels.get(week) || `S${week}`,
        weekIndex: i,
        revenue: data.revenue,
        orders: data.orders,
        ticket: data.orders > 0 ? data.revenue / data.orders : 0,
        revenueChange,
      });
    }
  }

  return cells;
}

function getDaySpan(period: OrgPeriod): number {
  switch (period) {
    case "7d": return 7;
    case "mtd": return 30;
    case "last_month": return 30;
    default: return 30;
  }
}

function getPeriodDates(today: Date, period: OrgPeriod, customRange?: { from?: Date; to?: Date }) {
  switch (period) {
    case "custom": {
      if (customRange?.from && customRange?.to) {
        const span = differenceInDays(customRange.to, customRange.from) + 1;
        return {
          currentStart: format(customRange.from, "yyyy-MM-dd"),
          currentEnd: format(customRange.to, "yyyy-MM-dd"),
          prevStart: format(subDays(customRange.from, span), "yyyy-MM-dd"),
          prevEnd: format(subDays(customRange.from, 1), "yyyy-MM-dd"),
        };
      }
      return {
        currentStart: format(subDays(today, 29), "yyyy-MM-dd"),
        currentEnd: format(today, "yyyy-MM-dd"),
        prevStart: format(subDays(today, 59), "yyyy-MM-dd"),
        prevEnd: format(subDays(today, 30), "yyyy-MM-dd"),
      };
    }
    case "7d":
      return {
        currentStart: format(subDays(today, 6), "yyyy-MM-dd"),
        currentEnd: format(today, "yyyy-MM-dd"),
        prevStart: format(subDays(today, 13), "yyyy-MM-dd"),
        prevEnd: format(subDays(today, 7), "yyyy-MM-dd"),
      };
    case "mtd": {
      const ms = startOfMonth(today);
      const pms = startOfMonth(subMonths(today, 1));
      const day = today.getDate();
      const pme = new Date(pms);
      pme.setDate(Math.min(day, endOfMonth(subMonths(today, 1)).getDate()));
      return {
        currentStart: format(ms, "yyyy-MM-dd"),
        currentEnd: format(today, "yyyy-MM-dd"),
        prevStart: format(pms, "yyyy-MM-dd"),
        prevEnd: format(pme, "yyyy-MM-dd"),
      };
    }
    case "last_month": {
      const lms = startOfMonth(subMonths(today, 1));
      const lme = endOfMonth(subMonths(today, 1));
      return {
        currentStart: format(lms, "yyyy-MM-dd"),
        currentEnd: format(lme, "yyyy-MM-dd"),
        prevStart: format(startOfMonth(subMonths(today, 2)), "yyyy-MM-dd"),
        prevEnd: format(endOfMonth(subMonths(today, 2)), "yyyy-MM-dd"),
      };
    }
    case "today": {
      const todayStr = format(today, "yyyy-MM-dd");
      return { currentStart: todayStr, currentEnd: todayStr, prevStart: format(subDays(today, 1), "yyyy-MM-dd"), prevEnd: format(subDays(today, 1), "yyyy-MM-dd") };
    }
    case "yesterday": {
      return { currentStart: format(subDays(today, 1), "yyyy-MM-dd"), currentEnd: format(subDays(today, 1), "yyyy-MM-dd"), prevStart: format(subDays(today, 2), "yyyy-MM-dd"), prevEnd: format(subDays(today, 2), "yyyy-MM-dd") };
    }
    case "3m":
      return { currentStart: format(subDays(today, 89), "yyyy-MM-dd"), currentEnd: format(today, "yyyy-MM-dd"), prevStart: format(subDays(today, 179), "yyyy-MM-dd"), prevEnd: format(subDays(today, 90), "yyyy-MM-dd") };
    case "ytd": {
      const ys = new Date(today.getFullYear(), 0, 1);
      const pys = new Date(today.getFullYear() - 1, 0, 1);
      const pye = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate());
      return { currentStart: format(ys, "yyyy-MM-dd"), currentEnd: format(today, "yyyy-MM-dd"), prevStart: format(pys, "yyyy-MM-dd"), prevEnd: format(pye, "yyyy-MM-dd") };
    }
    default:
      return {
        currentStart: format(subDays(today, 29), "yyyy-MM-dd"),
        currentEnd: format(today, "yyyy-MM-dd"),
        prevStart: format(subDays(today, 59), "yyyy-MM-dd"),
        prevEnd: format(subDays(today, 30), "yyyy-MM-dd"),
      };
  }
}

function emptyData(): OrgStrategicData {
  return { channelShares: [], weeklyHeatmap: [], growthRates: [], efficiency: [], totals: { metaSpend: 0, googleSpend: 0, tiktokSpend: 0, orgRoas: 0 } };
}
