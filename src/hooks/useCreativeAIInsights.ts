import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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

function hashData(data: any): string {
  const str = JSON.stringify(data);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return hash.toString(36);
}

interface UseCreativeAIInsightsOptions {
  creatives: Creative[];
  summary: CreativeRadarSummary | null;
  enabled?: boolean;
}

export function useCreativeAIInsights({ creatives, summary, enabled = true }: UseCreativeAIInsightsOptions) {
  const { currentAccount, currentOrg } = useApp();
  const queryClient = useQueryClient();

  const dataHash = hashData({ creatives: creatives.map(c => ({ id: c.ad_id, spend: c.spend, roas: c.roas })), summary });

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
    enabled: enabled && !!currentAccount?.id && creatives.length > 0,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 1,
  });

  const regenerateMutation = useMutation({
    mutationFn: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["creative-ai-insights", currentAccount?.id],
      });
    },
  });

  return {
    ...query,
    regenerate: regenerateMutation.mutate,
    isRegenerating: regenerateMutation.isPending,
  };
}
