import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Brain, Loader2, Sparkles, AlertTriangle, TrendingUp, TrendingDown } from "lucide-react";
import { FeesTotals, PaymentSummary, InstallmentSummary, usePaymentFeeRules } from "@/hooks/usePaymentFees";
import { useApp } from "@/contexts/AppContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import { ABSORPTION_MODE_LABELS, AbsorptionMode } from "@/lib/feesConstants";

interface FeesCognitiveCardProps {
  totals: FeesTotals | undefined;
  byPaymentMethod: PaymentSummary[];
  byInstallments: InstallmentSummary[];
  dateRange: { from: Date; to: Date };
}

export function FeesCognitiveCard({ 
  totals, 
  byPaymentMethod, 
  byInstallments,
  dateRange 
}: FeesCognitiveCardProps) {
  const { currentAccount } = useApp();
  const { rules } = usePaymentFeeRules();
  const [isGenerating, setIsGenerating] = useState(false);
  const [insights, setInsights] = useState<string | null>(null);

  const handleGenerateInsights = async () => {
    if (!currentAccount || !totals) return;

    setIsGenerating(true);
    try {
      // Build absorption rules summary for AI context
      const absorptionRules = rules.map(r => ({
        payment_method: r.payment_method,
        gateway: r.gateway,
        absorption_mode: r.absorption_mode,
        absorption_label: ABSORPTION_MODE_LABELS[r.absorption_mode as AbsorptionMode] || r.absorption_mode,
        hybrid_threshold: r.absorption_mode === 'hybrid' 
          ? (r.hybrid_rule_json as { merchant_until?: number })?.merchant_until || 3
          : null,
      }));

      // Prepare input JSON for the cognitive agent
      const inputJson = {
        context: {
          org: currentAccount.name,
          account: currentAccount.id,
          timezone: currentAccount.timezone || "America/Sao_Paulo",
          period: {
            label: "período selecionado",
            start: dateRange.from.toISOString().split('T')[0],
            end: dateRange.to.toISOString().split('T')[0],
          },
        },
        totals_kpis: {
          revenue_total: totals.revenueTotal,
          revenue_source: totals.revenueSource,
          orders_total: totals.ordersTotal,
          fees_total: totals.feesTotal,
          fees_pct_of_revenue: totals.feesPctOfRevenue,
          merchant_paid_fees: totals.merchantPaidFees,
          customer_paid_fees: totals.customerPaidFees,
          fee_per_order_avg: totals.feePerOrderAvg,
          installment_profit_loss: totals.installmentProfitLoss,
        },
        absorption_rules: absorptionRules,
        by_payment_method: byPaymentMethod.map(m => ({
          method: m.method,
          gateway: m.gateway,
          orders_count: m.ordersCount,
          revenue: m.revenue,
          fees_estimated: m.feesEstimated,
          fees_pct: m.feesPct,
          share_orders: m.shareOrders,
          share_revenue: m.shareRevenue,
          avg_ticket: m.avgTicket,
          customer_paid_interest: m.customerPaidInterest,
        })),
        by_installments: byInstallments.map(i => ({
          installments: i.installments,
          orders_count: i.ordersCount,
          revenue: i.revenue,
          fees_estimated: i.feesEstimated,
          fees_pct: i.feesPct,
          customer_paid_interest: i.customerPaidInterest,
          profit_loss: i.profitLoss,
          absorption_mode: i.absorptionMode,
        })),
      };

      // Call dedicated fees insights edge function
      const { data, error } = await supabase.functions.invoke('generate-fees-insights', {
        body: inputJson,
      });

      if (error) throw error;

      setInsights(data?.insights || "Não foi possível gerar insights no momento.");
    } catch (err) {
      console.error("Error generating insights:", err);
      toast.error("Erro ao gerar insights de IA");
    } finally {
      setIsGenerating(false);
    }
  };

  // Quick insights based on data
  const quickInsights = [];
  if (totals && totals.feesPctOfRevenue > 5) {
    quickInsights.push({
      type: 'warning',
      icon: AlertTriangle,
      text: `Taxas representam ${totals.feesPctOfRevenue.toFixed(2)}% da receita - acima da média do mercado (3-4%)`,
    });
  }

  const pixData = byPaymentMethod.filter(m => m.method === 'pix');
  const cardData = byPaymentMethod.filter(m => m.method === 'credit_card');
  const pixShare = pixData.reduce((sum, m) => sum + m.shareRevenue, 0);
  const cardShare = cardData.reduce((sum, m) => sum + m.shareRevenue, 0);

  if (pixShare < 30 && cardShare > 50) {
    quickInsights.push({
      type: 'opportunity',
      icon: TrendingUp,
      text: `Pix representa apenas ${pixShare.toFixed(1)}% da receita. Aumentar para 50% pode reduzir taxas em ~40%`,
    });
  }

  const highInstallments = byInstallments.filter(i => i.installments >= 10 && i.feesPct > 10);
  if (highInstallments.length > 0) {
    const totalHighInstallmentRevenue = highInstallments.reduce((sum, i) => sum + i.revenue, 0);
    const totalRevenue = byInstallments.reduce((sum, i) => sum + i.revenue, 0);
    const pct = totalRevenue > 0 ? (totalHighInstallmentRevenue / totalRevenue) * 100 : 0;
    if (pct > 5) {
      quickInsights.push({
        type: 'warning',
        icon: TrendingDown,
        text: `Parcelamentos 10-12x com taxa >10% representam ${pct.toFixed(1)}% da receita. Considere limitar ou repassar juros`,
      });
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">IA Cognitiva — Taxas</CardTitle>
          </div>
          <Button 
            onClick={handleGenerateInsights} 
            disabled={isGenerating || !totals}
            size="sm"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Analisando...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                Gerar Diagnóstico
              </>
            )}
          </Button>
        </div>
        <CardDescription>
          Análise inteligente de taxas e recomendações de economia
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Quick insights */}
        {quickInsights.length > 0 && !insights && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Alertas Rápidos
            </p>
            {quickInsights.map((insight, idx) => {
              const Icon = insight.icon;
              return (
                <div 
                  key={idx}
                  className={`flex items-start gap-2 p-3 rounded-lg text-sm ${
                    insight.type === 'warning' ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary'
                  }`}
                >
                  <Icon className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <span>{insight.text}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* AI Generated insights */}
        {insights && (
          <div className="prose prose-sm dark:prose-invert max-w-none">
            <ReactMarkdown>{insights}</ReactMarkdown>
          </div>
        )}

        {/* Placeholder */}
        {!insights && quickInsights.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            <Brain className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>Clique em "Gerar Diagnóstico" para uma análise detalhada</p>
            <p className="text-xs mt-1">A IA irá analisar taxas, identificar vazamentos e sugerir ações</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
