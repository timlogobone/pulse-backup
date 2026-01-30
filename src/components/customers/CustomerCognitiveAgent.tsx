import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { 
  Brain, Sparkles, Loader2, ChevronDown, ChevronUp, AlertCircle, Info 
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { 
  CustomerRFV, 
  CohortSummary, 
  ClusterSummary, 
  HealthKPIs,
  CLUSTER_LABELS 
} from "@/hooks/useCustomerIntelligence";
import ReactMarkdown from "react-markdown";

interface CustomerCognitiveAgentProps {
  customers: CustomerRFV[];
  cohorts: CohortSummary[];
  clusters: ClusterSummary[];
  healthKPIs: HealthKPIs;
  isDataLoading?: boolean;
}

export function CustomerCognitiveAgent({
  customers,
  cohorts,
  clusters,
  healthKPIs,
  isDataLoading,
}: CustomerCognitiveAgentProps) {
  const { currentAccount } = useApp();
  const [isOpen, setIsOpen] = useState(true);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasData = customers.length > 0;

  const generateAnalysis = async () => {
    if (!currentAccount?.id || !hasData) return;

    setIsLoading(true);
    setError(null);

    try {
      // Prepare input data
      const inputData = {
        context: {
          account: currentAccount.name,
          timezone: "America/Sao_Paulo",
          last_refresh_at: customers[0]?.updated_at || new Date().toISOString(),
        },
        summary_kpis: {
          customers_total: healthKPIs.totalCustomers,
          active_customers: healthKPIs.activeCustomers,
          recurring_customers: healthKPIs.recurringCustomers,
          recurring_pct: healthKPIs.recurringPct,
          revenue_recurring: healthKPIs.revenueRecurring,
          revenue_new: healthKPIs.revenueNew,
          avg_ticket_recurring: healthKPIs.avgTicketRecurring,
          avg_time_to_2nd_order: healthKPIs.avgTimeToSecondOrder,
          avg_time_to_3rd_order: healthKPIs.avgTimeToThirdOrder,
          customers_at_risk: healthKPIs.customersAtRisk,
          customers_at_risk_pct: healthKPIs.customersAtRiskPct,
          customers_lost: healthKPIs.customersLost,
          customers_lost_pct: healthKPIs.customersLostPct,
          one_timers: healthKPIs.oneTimers,
          one_timers_pct: healthKPIs.oneTimersPct,
        },
        clusters: clusters.map(c => ({
          cluster_name: CLUSTER_LABELS[c.cluster]?.label || c.cluster,
          customers_count: c.customers_count,
          revenue: c.total_revenue,
          orders: c.total_orders,
          aov: c.avg_ticket,
          avg_R_days: c.avg_r_days,
          avg_F: c.avg_f,
          avg_V: c.avg_v,
          share_of_revenue: healthKPIs.revenueRecurring + healthKPIs.revenueNew > 0
            ? (c.total_revenue / (healthKPIs.revenueRecurring + healthKPIs.revenueNew)) * 100
            : 0,
          share_of_customers: healthKPIs.totalCustomers > 0
            ? (c.customers_count / healthKPIs.totalCustomers) * 100
            : 0,
        })),
        cohorts: cohorts.slice(0, 6).map(c => ({
          cohort_month: c.cohort_month,
          acquired_customers: c.acquired_customers,
          repurchase_30d_rate: c.repurchase_30d_rate,
          repurchase_60d_rate: c.repurchase_60d_rate,
          repurchase_90d_rate: c.repurchase_90d_rate,
          cohort_aov: c.cohort_aov,
          cohort_revenue: c.cohort_revenue,
        })),
        // Sample of top customers for context
        customers_sample: customers.slice(0, 20).map(c => ({
          R_days: c.days_since_last_order,
          F_orders: c.total_orders,
          V_total: c.total_revenue,
          cluster: CLUSTER_LABELS[c.cluster]?.label || c.cluster,
          state: c.state,
        })),
      };

      const { data, error: fnError } = await supabase.functions.invoke(
        "generate-customer-insights",
        { body: { accountId: currentAccount.id, inputData } }
      );

      if (fnError) throw fnError;
      if (data?.error) throw new Error(data.error);

      setAnalysis(data.analysis);
    } catch (err: any) {
      console.error("Error generating customer insights:", err);
      setError(err.message || "Erro ao gerar análise");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <TooltipProvider>
      <Card className="glass-card overflow-hidden">
        <Collapsible open={isOpen} onOpenChange={setIsOpen}>
          <CollapsibleTrigger asChild>
            <CardHeader className="pb-2 pt-4 px-5 cursor-pointer hover:bg-muted/30 transition-colors">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Brain className="h-4 w-4 text-primary" />
                  <CardTitle className="text-base font-medium text-foreground/90">
                    Agente Cognitivo
                  </CardTitle>
                  <span className="text-foreground/40 font-normal">—</span>
                  <span className="text-foreground/60 font-normal text-sm">Customer Intelligence</span>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info className="h-4 w-4 text-foreground/40 cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent side="right" className="max-w-sm text-sm">
                      <p className="font-medium mb-1">Agente Cognitivo de Clientes:</p>
                      <p className="mb-2">Análise estratégica automatizada que cruza todos os dados de retenção, LTV e churn para gerar:</p>
                      <ul className="list-disc pl-4 space-y-1 text-foreground/70">
                        <li>Diagnóstico da saúde da base</li>
                        <li>Priorização de clusters para ação</li>
                        <li>Playbooks de CRM prontos para usar</li>
                        <li>Listas recomendadas para exportar</li>
                        <li>Ações priorizadas para próximas 72h</li>
                      </ul>
                    </TooltipContent>
                  </Tooltip>
                </div>
                {isOpen ? (
                  <ChevronUp className="h-4 w-4 text-foreground/40" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-foreground/40" />
                )}
              </div>
            </CardHeader>
          </CollapsibleTrigger>

          <CollapsibleContent>
            <CardContent className="px-5 pb-5">
              {!hasData || isDataLoading ? (
                <div className="py-6 text-center">
                  <p className="text-sm text-foreground/50">
                    Atualize a base de clientes para ativar a análise cognitiva.
                  </p>
                </div>
              ) : analysis ? (
                <div className="space-y-4">
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    <ReactMarkdown
                      components={{
                        h1: ({ children }) => (
                          <h3 className="text-lg font-semibold text-primary mt-4 mb-2">{children}</h3>
                        ),
                        h2: ({ children }) => (
                          <h4 className="text-base font-semibold text-foreground mt-4 mb-2">{children}</h4>
                        ),
                        h3: ({ children }) => (
                          <h5 className="text-sm font-semibold text-foreground/80 mt-3 mb-1">{children}</h5>
                        ),
                        p: ({ children }) => (
                          <p className="text-sm text-foreground/80 leading-relaxed mb-2">{children}</p>
                        ),
                        ul: ({ children }) => (
                          <ul className="text-sm text-foreground/80 list-disc pl-4 space-y-1 mb-2">{children}</ul>
                        ),
                        ol: ({ children }) => (
                          <ol className="text-sm text-foreground/80 list-decimal pl-4 space-y-1 mb-2">{children}</ol>
                        ),
                        strong: ({ children }) => (
                          <strong className="font-semibold text-foreground">{children}</strong>
                        ),
                      }}
                    >
                      {analysis}
                    </ReactMarkdown>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={generateAnalysis}
                    disabled={isLoading}
                    className="mt-4 h-8 text-xs"
                  >
                    <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                    Regenerar Análise
                  </Button>
                </div>
              ) : error ? (
                <div className="py-4 flex flex-col items-center gap-3">
                  <div className="flex items-center gap-2 text-destructive">
                    <AlertCircle className="h-4 w-4" />
                    <p className="text-sm">{error}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={generateAnalysis}
                    className="h-8 text-xs"
                  >
                    Tentar Novamente
                  </Button>
                </div>
              ) : (
                <div className="py-6 flex flex-col items-center gap-3">
                  {isLoading ? (
                    <>
                      <Loader2 className="h-6 w-6 text-primary animate-spin" />
                      <p className="text-sm text-foreground/60">Analisando base de clientes...</p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm text-foreground/50 text-center max-w-md">
                        Clique para gerar uma análise estratégica completa da sua base de clientes, 
                        incluindo diagnóstico de clusters, mapa de risco e playbooks de ação.
                      </p>
                      <Button
                        onClick={generateAnalysis}
                        size="sm"
                        className="h-9 px-4"
                      >
                        <Sparkles className="h-4 w-4 mr-2" />
                        Analisar com I.A.
                      </Button>
                    </>
                  )}
                </div>
              )}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    </TooltipProvider>
  );
}
