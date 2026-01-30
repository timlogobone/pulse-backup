import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useCallback, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { Creative, CreativeRadarSummary } from "./useCreativeRadar";
import { CREATIVE_BENCHMARKS } from "./useCreativeMetricsConfig";

export interface QuickRead {
  going_well: string;
  stuck: string;
  hidden_risk: string;
}

export interface CreativeDiagnosis {
  format_patterns: string;
  template_patterns?: string;
  bottleneck: "Hook" | "Clique" | "Conversão";
}

export interface CreativeRanking {
  creative_id: string;
  creative_name: string;
  category: "Campeão" | "Promissor" | "Bom de Hook" | "Bom de Clique" | "Fadiga" | "Desperdício";
  action: "ESCALAR" | "MANTER" | "VARIAR" | "REDIRECIONAR" | "PAUSAR";
  reason: string;
  rule?: string;
}

export interface Opportunity {
  opportunity: string;
  impact: "alto" | "médio" | "baixo";
  effort: "alto" | "médio" | "baixo";
}

export interface TestPlan {
  hypothesis: string;
  change: string;
  lead_metric: string;
  success_criteria: string;
}

export interface BudgetRules {
  scale_rules: string[];
  pause_rules: string[];
  weekly_routine?: string;
}

export interface CreativeAIInsightsResponse {
  quick_read: QuickRead;
  creative_diagnosis: CreativeDiagnosis;
  ranking: CreativeRanking[];
  opportunities: Opportunity[];
  test_plan?: TestPlan[];
  budget_rules: BudgetRules;
  missing_data?: string[];
}

export interface UseCreativeAIInsightsResult {
  data: CreativeAIInsightsResponse | undefined;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  refetch: () => void;
  generate: () => void;
  hasGenerated: boolean;
  dataUpdatedAt: number | undefined;
  regenerate: () => void;
  isRegenerating: boolean;
}

// Generate a stable hash using rounded values
function generateStableHash(creatives: Creative[], summary: CreativeRadarSummary | null): string {
  const creativesSum = creatives.reduce((acc, c) => acc + Math.round(c.spend || 0) + Math.round(c.revenue || 0), 0);
  const summaryValue = summary ? Math.round(summary.spend || 0) + Math.round(summary.revenue || 0) : 0;
  return `${creatives.length}-${creativesSum}-${summaryValue}`;
}

interface UseCreativeAIInsightsOptions {
  creatives: Creative[];
  summary: CreativeRadarSummary | null;
  enabled?: boolean;
}

export function useCreativeAIInsights({ creatives, summary, enabled = true }: UseCreativeAIInsightsOptions): UseCreativeAIInsightsResult {
  const { currentAccount, currentOrg } = useApp();
  const queryClient = useQueryClient();
  const [hasRequested, setHasRequested] = useState(false);

  // Generate stable hash
  const dataHash = useMemo(
    () => generateStableHash(creatives, summary),
    [creatives.length, summary?.spend, summary?.revenue]
  );

  const query = useQuery({
    queryKey: ["creative-ai-insights", currentAccount?.id, dataHash],
    queryFn: async (): Promise<CreativeAIInsightsResponse> => {
      const { data, error } = await supabase.functions.invoke("generate-creative-insights", {
        body: {
          context: {
            org: currentOrg?.name,
            account: currentAccount?.name,
            period: "30d",
          },
          kpis: {
            ctr_link_avg: summary?.ctrLink || 0,
            tsr_avg: summary?.tsrAvg || 0,
            roas_avg: summary?.roasAvg || 0,
            revenue: summary?.revenue || 0,
            purchases: summary?.purchases || 0,
            spend: summary?.spend || 0,
            deltas: {
              ctr_link: summary?.ctrLinkDelta || 0,
              tsr: summary?.tsrDelta || 0,
              roas: summary?.roasDelta || 0,
              revenue: summary?.revenueDelta || 0,
              purchases: summary?.purchasesDelta || 0,
            },
          },
          creatives: creatives.map(c => ({
            creative_id: c.ad_id,
            name: c.ad_name,
            format: c.format,
            spend: c.spend,
            impressions: c.impressions,
            purchases: c.purchases,
            revenue: c.revenue,
            roas: c.roas,
            tsr: c.tsr,
            ctr_link: c.ctr_link,
            ctr_all: c.ctr_all,
            connect_rate: c.connect_rate,
            conv_rate: c.conv_rate,
          })),
          benchmarks: CREATIVE_BENCHMARKS,
        },
      });

      if (error) throw error;
      return data as CreativeAIInsightsResponse;
    },
    // Only fetch when user explicitly requests
    enabled: enabled && !!currentAccount?.id && creatives.length > 0 && hasRequested,
    staleTime: 30 * 60 * 1000, // 30 minutes
    gcTime: 60 * 60 * 1000, // 1 hour
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const regenerateMutation = useMutation({
    mutationFn: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["creative-ai-insights", currentAccount?.id],
      });
    },
  });

  const generate = useCallback(() => {
    setHasRequested(true);
    if (query.data) {
      query.refetch();
    }
  }, [query]);

  return {
    data: query.data,
    isLoading: query.isLoading && hasRequested,
    isFetching: query.isFetching,
    isError: query.isError,
    refetch: query.refetch,
    generate,
    hasGenerated: hasRequested && !!query.data,
    dataUpdatedAt: query.dataUpdatedAt,
    regenerate: regenerateMutation.mutate,
    isRegenerating: regenerateMutation.isPending,
  };
}
