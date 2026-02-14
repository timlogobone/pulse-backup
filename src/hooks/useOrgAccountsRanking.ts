import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useOrg } from "@/contexts/OrgContext";
import { format, subDays } from "date-fns";

export interface AccountRanking {
  id: string;
  name: string;
  platform: string | null;
  revenue: number;
  spend: number;
  roas: number;
  orders: number;
  ticket: number;
  hasIntegration: boolean;
  lastSyncAt: string | null;
}

export interface OrgTrendPoint {
  date: string;
  label: string;
  revenue: number;
  spend: number;
}

export function useOrgAccountsRanking() {
  const { currentOrg } = useOrg();

  return useQuery({
    queryKey: ["org-accounts-ranking", currentOrg?.id],
    queryFn: async (): Promise<{ accounts: AccountRanking[]; trend: OrgTrendPoint[] }> => {
      if (!currentOrg) return { accounts: [], trend: [] };

      // Fetch active accounts
      const { data: accounts, error: accError } = await supabase
        .from("ecommerce_accounts")
        .select("id, name, platform")
        .eq("org_id", currentOrg.id)
        .eq("is_active", true);

      if (accError) throw accError;
      if (!accounts || accounts.length === 0) return { accounts: [], trend: [] };

      const accountIds = accounts.map((a) => a.id);
      const today = new Date();
      const thirtyDaysAgo = format(subDays(today, 29), "yyyy-MM-dd");
      const todayStr = format(today, "yyyy-MM-dd");

      // Fetch KPI data for last 30 days
      const { data: kpiData, error: kpiError } = await supabase
        .from("kpi_daily")
        .select("account_id, date, revenue, spend, orders_approved")
        .in("account_id", accountIds)
        .gte("date", thirtyDaysAgo)
        .lte("date", todayStr);

      if (kpiError) throw kpiError;

      // Fetch integrations status
      const { data: integrations } = await supabase
        .from("account_integrations")
        .select("account_id, last_sync_at, status")
        .in("account_id", accountIds);

      // Build per-account ranking
      const rankingMap = new Map<string, AccountRanking>();
      for (const acc of accounts) {
        const accKpi = (kpiData || []).filter((k) => k.account_id === acc.id);
        const revenue = accKpi.reduce((s, k) => s + (k.revenue || 0), 0);
        const spend = accKpi.reduce((s, k) => s + (k.spend || 0), 0);
        const orders = accKpi.reduce((s, k) => s + (k.orders_approved || 0), 0);
        const roas = spend > 0 ? revenue / spend : 0;
        const ticket = orders > 0 ? revenue / orders : 0;

        const accIntegrations = (integrations || []).filter((i) => i.account_id === acc.id);
        const hasIntegration = accIntegrations.length > 0;
        const lastSyncAt = accIntegrations
          .map((i) => i.last_sync_at)
          .filter(Boolean)
          .sort()
          .reverse()[0] || null;

        rankingMap.set(acc.id, {
          id: acc.id,
          name: acc.name,
          platform: acc.platform,
          revenue,
          spend,
          roas,
          orders,
          ticket,
          hasIntegration,
          lastSyncAt,
        });
      }

      // Build daily trend (aggregated across all accounts)
      const trendMap = new Map<string, { revenue: number; spend: number }>();
      for (let i = 0; i < 30; i++) {
        const d = format(subDays(today, 29 - i), "yyyy-MM-dd");
        trendMap.set(d, { revenue: 0, spend: 0 });
      }
      for (const k of kpiData || []) {
        const entry = trendMap.get(k.date);
        if (entry) {
          entry.revenue += k.revenue || 0;
          entry.spend += k.spend || 0;
        }
      }

      const trend: OrgTrendPoint[] = Array.from(trendMap.entries()).map(([date, vals]) => ({
        date,
        label: format(new Date(date + "T12:00:00"), "dd/MM"),
        revenue: vals.revenue,
        spend: vals.spend,
      }));

      const accountsRanking = Array.from(rankingMap.values()).sort((a, b) => b.revenue - a.revenue);

      return { accounts: accountsRanking, trend };
    },
    enabled: !!currentOrg,
    staleTime: 60000,
  });
}
