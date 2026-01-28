import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format } from "date-fns";

export interface SocialInstagramDailyData {
  id: string;
  account_id: string;
  date: string;
  total_followers: number;
  new_followers: number;
  lost_followers: number;
  reach: number;
  total_interactions: number;
  avg_likes: number;
  avg_comments: number;
  created_at: string;
  // Instagram Insights fields
  impressions?: number;
}

export function useSocialInstagramDaily(year: number, month: number) {
  const { currentAccount } = useApp();

  const { data: dailyData = [], isLoading, error } = useQuery({
    queryKey: ["social-instagram-daily", currentAccount?.id, year, month],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const startDate = format(new Date(year, month - 1, 1), "yyyy-MM-dd");
      const endDate = format(new Date(year, month, 0), "yyyy-MM-dd");

      const { data, error } = await supabase
        .from("social_instagram_daily")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate)
        .lte("date", endDate)
        .order("date", { ascending: true });

      if (error) throw error;
      return (data || []) as SocialInstagramDailyData[];
    },
    enabled: !!currentAccount?.id,
  });

  return {
    dailyData,
    isLoading,
    error,
  };
}
