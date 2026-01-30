import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface SuperAdminStats {
  totalOrgs: number;
  pendingOrgs: number;
  activeOrgs: number;
  suspendedOrgs: number;
  totalAccounts: number;
  totalUsers: number;
  activeSubscriptions: number;
}

export function useSuperAdminStats() {
  return useQuery({
    queryKey: ["superadmin-stats"],
    queryFn: async (): Promise<SuperAdminStats> => {
      // Fetch organizations count by status
      const { data: orgsData, error: orgsError } = await supabase
        .from("organizations")
        .select("status");

      if (orgsError) throw orgsError;

      const pendingOrgs = orgsData?.filter((o) => o.status === "pending").length || 0;
      const activeOrgs = orgsData?.filter((o) => o.status === "active").length || 0;
      const suspendedOrgs = orgsData?.filter((o) => o.status === "suspended").length || 0;
      const totalOrgs = orgsData?.length || 0;

      // Fetch accounts count
      const { count: accountsCount, error: accountsError } = await supabase
        .from("ecommerce_accounts")
        .select("*", { count: "exact", head: true })
        .eq("is_active", true);

      if (accountsError) throw accountsError;

      // Fetch users count
      const { count: usersCount, error: usersError } = await supabase
        .from("app_users")
        .select("*", { count: "exact", head: true });

      if (usersError) throw usersError;

      // Fetch active subscriptions
      const { count: subsCount, error: subsError } = await supabase
        .from("subscriptions")
        .select("*", { count: "exact", head: true })
        .eq("status", "active");

      if (subsError) throw subsError;

      return {
        totalOrgs,
        pendingOrgs,
        activeOrgs,
        suspendedOrgs,
        totalAccounts: accountsCount || 0,
        totalUsers: usersCount || 0,
        activeSubscriptions: subsCount || 0,
      };
    },
    staleTime: 30000, // 30 seconds
  });
}
