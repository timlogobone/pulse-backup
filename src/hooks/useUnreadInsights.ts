import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";

export function useUnreadInsights() {
  const { currentAccount } = useApp();

  return useQuery({
    queryKey: ["unread-insights-count", currentAccount?.id],
    queryFn: async () => {
      if (!currentAccount?.id) return 0;

      const { count, error } = await supabase
        .from("ai_insights")
        .select("*", { count: "exact", head: true })
        .eq("account_id", currentAccount.id)
        .eq("is_read", false);

      if (error) throw error;
      return count || 0;
    },
    enabled: !!currentAccount?.id,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: true,
  });
}
