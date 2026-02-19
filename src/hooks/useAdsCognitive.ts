import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface AdsInsightsResult {
  executive_summary: {
    situation: string;
    improved?: string;
    worsened?: string;
    bottleneck: string;
    decision: string;
    data_confidence: string;
  };
  channel_diagnostic?: {
    meta?: string;
    google?: string;
  };
  problem_category: {
    category: string;
    justification: string;
  };
  top_actions: Array<{
    priority: string;
    where: string;
    what: string;
    why?: string;
    measure?: string;
    risk?: string;
  }>;
  budget_recommendations?: {
    message: string;
  };
  test_ideas?: Array<{
    hypothesis: string;
    test: string;
    success_metric: string;
    duration: string;
  }>;
  checklist: {
    next_24h: string[];
    next_7d: string[];
  };
}

export function useAdsCognitive() {
  const [data, setData] = useState<AdsInsightsResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = async (payload: Record<string, any>) => {
    setIsLoading(true);
    setError(null);
    try {
      const { data: result, error: fnError } = await supabase.functions.invoke("generate-ads-insights", {
        body: payload,
      });

      if (fnError) throw fnError;
      if (result?.error) throw new Error(result.error);

      setData(result as AdsInsightsResult);
    } catch (err: any) {
      setError(err.message || "Erro ao gerar análise");
    } finally {
      setIsLoading(false);
    }
  };

  return { data, isLoading, error, generate };
}
