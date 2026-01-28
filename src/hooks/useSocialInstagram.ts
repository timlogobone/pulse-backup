import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { toast } from "sonner";

export interface SocialInstagramData {
  id?: string;
  account_id: string;
  year: number;
  month: number;
  reach: number;
  profile_visits: number;
  link_clicks: number;
  new_followers: number;
  lost_followers: number;
  boost_spend: number;
  notes?: string;
  created_at?: string;
  updated_at?: string;
  // Engagement metrics
  total_followers?: number;
  total_interactions?: number;
  avg_likes?: number;
  avg_comments?: number;
  avg_likes_daily?: number;
  avg_comments_daily?: number;
  // Instagram Insights breakdown fields
  impressions?: number;
  reach_followers?: number;
  reach_non_followers?: number;
  interactions_followers?: number;
  interactions_non_followers?: number;
}

export interface FunnelRates {
  reachToProfile: number;
  profileToLink: number;
  reachToFollowers: number;
  profileToFollowers: number;
  churnRate: number;
  costPerFollower: number | null;
}

export interface Bottleneck {
  step: string;
  rate: number;
}

export function calculateFunnelRates(data: SocialInstagramData): FunnelRates {
  const { reach, profile_visits, link_clicks, new_followers, lost_followers, boost_spend } = data;
  
  return {
    reachToProfile: reach > 0 ? (profile_visits / reach) * 100 : 0,
    profileToLink: profile_visits > 0 ? (link_clicks / profile_visits) * 100 : 0,
    reachToFollowers: reach > 0 ? (new_followers / reach) * 100 : 0,
    profileToFollowers: profile_visits > 0 ? (new_followers / profile_visits) * 100 : 0,
    churnRate: new_followers > 0 ? (lost_followers / new_followers) * 100 : 0,
    costPerFollower: new_followers > 0 && boost_spend > 0 ? boost_spend / new_followers : null,
  };
}

export function findBottleneck(rates: FunnelRates): Bottleneck {
  const steps: Bottleneck[] = [
    { step: "Alcance → Perfil", rate: rates.reachToProfile },
    { step: "Perfil → Link", rate: rates.profileToLink },
    { step: "Alcance → Seguidores", rate: rates.reachToFollowers },
  ];

  return steps.reduce((min, current) => 
    current.rate < min.rate ? current : min
  , steps[0]);
}

export function useSocialInstagram(year: number) {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();

  const { data: yearData = [], isLoading, error } = useQuery({
    queryKey: ["social-instagram", currentAccount?.id, year],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("social_instagram_monthly")
        .select("*")
        .eq("account_id", currentAccount.id)
        .eq("year", year)
        .order("month", { ascending: true });

      if (error) throw error;
      return (data || []) as SocialInstagramData[];
    },
    enabled: !!currentAccount?.id,
  });

  // Query for rolling 12 months data
  const { data: rolling12Data = [] } = useQuery({
    queryKey: ["social-instagram-rolling12", currentAccount?.id],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const currentDate = new Date();
      const startDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 11, 1);
      const startYear = startDate.getFullYear();
      const startMonth = startDate.getMonth() + 1;

      const { data, error } = await supabase
        .from("social_instagram_monthly")
        .select("*")
        .eq("account_id", currentAccount.id)
        .or(
          `and(year.eq.${startYear},month.gte.${startMonth}),and(year.eq.${currentDate.getFullYear()},month.lte.${currentDate.getMonth() + 1})`
        )
        .order("year", { ascending: true })
        .order("month", { ascending: true });

      if (error) throw error;
      return (data || []) as SocialInstagramData[];
    },
    enabled: !!currentAccount?.id,
  });

  const getMonthData = (month: number): SocialInstagramData | undefined => {
    return yearData.find(d => d.month === month);
  };

  const annualTotals = yearData.reduce(
    (acc, curr) => ({
      reach: acc.reach + (curr.reach || 0),
      profile_visits: acc.profile_visits + (curr.profile_visits || 0),
      link_clicks: acc.link_clicks + (curr.link_clicks || 0),
      new_followers: acc.new_followers + (curr.new_followers || 0),
      lost_followers: acc.lost_followers + (curr.lost_followers || 0),
      boost_spend: acc.boost_spend + (curr.boost_spend || 0),
    }),
    { reach: 0, profile_visits: 0, link_clicks: 0, new_followers: 0, lost_followers: 0, boost_spend: 0 }
  );

  const avgChurnRate = annualTotals.new_followers > 0 
    ? (annualTotals.lost_followers / annualTotals.new_followers) * 100 
    : 0;

  const saveMutation = useMutation({
    mutationFn: async (data: Omit<SocialInstagramData, "id" | "created_at" | "updated_at">) => {
      if (!currentAccount?.id) throw new Error("No account selected");

      const { data: existing } = await supabase
        .from("social_instagram_monthly")
        .select("id")
        .eq("account_id", currentAccount.id)
        .eq("year", data.year)
        .eq("month", data.month)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from("social_instagram_monthly")
          .update({
            reach: data.reach,
            profile_visits: data.profile_visits,
            link_clicks: data.link_clicks,
            new_followers: data.new_followers,
            lost_followers: data.lost_followers,
            boost_spend: data.boost_spend,
            notes: data.notes,
          })
          .eq("id", existing.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("social_instagram_monthly")
          .insert({
            account_id: currentAccount.id,
            year: data.year,
            month: data.month,
            reach: data.reach,
            profile_visits: data.profile_visits,
            link_clicks: data.link_clicks,
            new_followers: data.new_followers,
            lost_followers: data.lost_followers,
            boost_spend: data.boost_spend,
            notes: data.notes,
          });

        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["social-instagram", currentAccount?.id, year] });
      toast.success("Dados salvos com sucesso!");
    },
    onError: (error) => {
      console.error("Error saving social data:", error);
      toast.error("Erro ao salvar dados");
    },
  });

  return {
    yearData,
    rolling12Data,
    isLoading,
    error,
    getMonthData,
    annualTotals,
    avgChurnRate,
    saveData: saveMutation.mutate,
    isSaving: saveMutation.isPending,
  };
}
