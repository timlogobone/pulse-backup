import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SocialInstagramData, FunnelRates } from "./useSocialInstagram";

export interface SocialInsights {
  monthlyReading: string;
  bottleneckInsight: string;
  nextMonthFocus: string;
  severity: "low" | "medium" | "high";
}

interface GenerateInsightsParams {
  year: number;
  month: number;
  data: SocialInstagramData;
  funnelRates: FunnelRates;
  bottleneck: string;
  previousMonth?: SocialInstagramData;
}

export function useSocialInsights() {
  const [insights, setInsights] = useState<SocialInsights | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateInsights = async (params: GenerateInsightsParams) => {
    setIsLoading(true);
    setError(null);

    try {
      const { data, error: fnError } = await supabase.functions.invoke("generate-social-insights", {
        body: {
          year: params.year,
          month: params.month,
          reach: params.data.reach,
          profile_visits: params.data.profile_visits,
          link_clicks: params.data.link_clicks,
          new_followers: params.data.new_followers,
          lost_followers: params.data.lost_followers,
          boost_spend: params.data.boost_spend,
          funnelRates: params.funnelRates,
          bottleneck: params.bottleneck,
          churnRate: params.funnelRates.churnRate,
          previousMonth: params.previousMonth,
        },
      });

      if (fnError) throw fnError;

      setInsights(data as SocialInsights);
      return data as SocialInsights;
    } catch (err) {
      console.error("Error generating social insights:", err);
      setError("Erro ao gerar insights. Tente novamente.");
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  const clearInsights = () => {
    setInsights(null);
    setError(null);
  };

  return {
    insights,
    isLoading,
    error,
    generateInsights,
    clearInsights,
  };
}
