import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useOrg } from "@/contexts/OrgContext";

export interface OrgStats {
  totalAccounts: number;
  totalMembers: number;
  totalRevenue: number;
  avgRoas: number;
}

export function useOrgStats() {
  const { currentOrg } = useOrg();

  return useQuery({
    queryKey: ["org-stats", currentOrg?.id],
    queryFn: async (): Promise<OrgStats> => {
      if (!currentOrg) {
        return {
          totalAccounts: 0,
          totalMembers: 0,
          totalRevenue: 0,
          avgRoas: 0,
        };
      }

      // Fetch accounts count for this org
      const { count: accountsCount, error: accountsError } = await supabase
        .from("ecommerce_accounts")
        .select("*", { count: "exact", head: true })
        .eq("org_id", currentOrg.id)
        .eq("is_active", true);

      if (accountsError) throw accountsError;

      // Fetch org members count
      const { count: membersCount, error: membersError } = await supabase
        .from("org_members")
        .select("*", { count: "exact", head: true })
        .eq("org_id", currentOrg.id)
        .eq("is_active", true);

      if (membersError) throw membersError;

      // Get all account IDs for this org to aggregate KPIs
      const { data: accounts } = await supabase
        .from("ecommerce_accounts")
        .select("id")
        .eq("org_id", currentOrg.id)
        .eq("is_active", true);

      let totalRevenue = 0;
      let totalSpend = 0;

      if (accounts && accounts.length > 0) {
        const accountIds = accounts.map((a) => a.id);
        
        // Get last 30 days KPI data
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const dateStr = thirtyDaysAgo.toISOString().split("T")[0];

        const { data: kpiData } = await supabase
          .from("kpi_daily")
          .select("revenue, spend")
          .in("account_id", accountIds)
          .gte("date", dateStr);

        if (kpiData) {
          totalRevenue = kpiData.reduce((sum, k) => sum + (k.revenue || 0), 0);
          totalSpend = kpiData.reduce((sum, k) => sum + (k.spend || 0), 0);
        }
      }

      const avgRoas = totalSpend > 0 ? totalRevenue / totalSpend : 0;

      return {
        totalAccounts: accountsCount || 0,
        totalMembers: membersCount || 0,
        totalRevenue,
        avgRoas,
      };
    },
    enabled: !!currentOrg,
    staleTime: 60000, // 1 minute
  });
}
