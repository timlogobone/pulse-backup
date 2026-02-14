import React, { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Brain, Sparkles, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import type { AccountRanking, OrgConsolidated } from "@/hooks/useOrgAccountsRanking";

interface OrgInsightsData {
  markdown: string;
  summary?: string;
  opportunities?: any[];
  risks?: any[];
}

interface OrgCognitiveCardProps {
  accounts: AccountRanking[];
  consolidated: OrgConsolidated;
  orgName: string;
  isAgency: boolean;
}

const CACHE_KEY = "org-cognitive-insights";
const CACHE_TTL = 30 * 60 * 1000; // 30 minutes

export function OrgCognitiveCard({
  accounts,
  consolidated,
  orgName,
  isAgency,
}: OrgCognitiveCardProps) {
  const [insights, setInsights] = useState<OrgInsightsData | null>(() => {
    try {
      const cached = sessionStorage.getItem(CACHE_KEY);
      if (cached) {
        const { data, ts } = JSON.parse(cached);
        if (Date.now() - ts < CACHE_TTL) return data;
      }
    } catch {}
    return null;
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fnError } = await supabase.functions.invoke(
        "generate-org-insights",
        {
          body: {
            accounts: accounts.slice(0, 15).map((a) => ({
              name: a.name,
              revenue: a.revenue,
              spend: a.spend,
              roas: a.roas,
              orders: a.orders,
              ticket: a.ticket,
              revenueChange: a.revenueChange,
              riskStatus: a.riskStatus,
            })),
            consolidated,
            orgName,
            isAgency,
          },
        }
      );

      if (fnError) throw fnError;

      setInsights(data as OrgInsightsData);
      sessionStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ data, ts: Date.now() })
      );
    } catch (err: any) {
      setError(err?.message || "Erro ao gerar análise");
    } finally {
      setLoading(false);
    }
  }, [accounts, consolidated, orgName, isAgency]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-2 pb-3">
        <Brain className="h-5 w-5 text-primary" />
        <div className="flex-1">
          <CardTitle className="text-base">🧠 IA Cognitiva — Organização</CardTitle>
        </div>
        {insights && (
          <Button
            variant="ghost"
            size="sm"
            onClick={generate}
            disabled={loading}
            className="h-7 px-2"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {!insights && !loading && (
          <div className="text-center py-4">
            <p className="text-sm text-muted-foreground mb-3">
              Gere uma análise inteligente cross-account com recomendações estratégicas.
            </p>
            <Button onClick={generate} disabled={loading} className="gap-2">
              <Sparkles className="h-4 w-4" />
              Gerar Análise
            </Button>
          </div>
        )}

        {loading && (
          <div className="space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
          </div>
        )}

        {error && (
          <p className="text-sm text-destructive text-center py-2">{error}</p>
        )}

        {insights && !loading && (
          <div className="prose prose-sm dark:prose-invert max-w-none">
            <ReactMarkdown>{insights.markdown}</ReactMarkdown>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
