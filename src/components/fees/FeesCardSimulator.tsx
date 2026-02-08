import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowRight, TrendingDown, CreditCard, Sparkles, Loader2 } from "lucide-react";
import { PaymentSummary, InstallmentSummary } from "@/hooks/usePaymentFees";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";

interface FeesCardSimulatorProps {
  byPaymentMethod: PaymentSummary[];
  byInstallments: InstallmentSummary[];
}

interface AIRecommendation {
  recommended_max_installments: number;
  current_max_installments: number;
  projected_savings: number;
  high_cost_installments: { installments: number; fee_pct: number; share: number }[];
  interest_pass_recommendation: string;
  confidence: "alta" | "média" | "baixa";
  explanation: string;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

export function FeesCardSimulator({ byPaymentMethod, byInstallments }: FeesCardSimulatorProps) {
  const [targetMaxInstallments, setTargetMaxInstallments] = useState(12);
  const [isLoadingAI, setIsLoadingAI] = useState(false);
  const [aiRecommendation, setAiRecommendation] = useState<AIRecommendation | null>(null);
  
  // Current state
  const cardData = byPaymentMethod.filter(m => m.method === 'credit_card');
  const totalCardRevenue = cardData.reduce((sum, m) => sum + m.revenue, 0);
  const totalCardFees = cardData.reduce((sum, m) => sum + m.feesEstimated, 0);
  const totalRevenue = byPaymentMethod.reduce((sum, m) => sum + m.revenue, 0);
  const cardShare = totalRevenue > 0 ? (totalCardRevenue / totalRevenue) * 100 : 0;
  
  const currentMaxInstallments = byInstallments.length > 0 
    ? Math.max(...byInstallments.map(i => i.installments)) 
    : 12;
  
  // Calculate projected fees if we limit installments
  const installmentsKept = byInstallments.filter(i => i.installments <= targetMaxInstallments);
  const installmentsRemoved = byInstallments.filter(i => i.installments > targetMaxInstallments);
  
  const revenueFromRemoved = installmentsRemoved.reduce((sum, i) => sum + i.revenue, 0);
  const feesFromRemoved = installmentsRemoved.reduce((sum, i) => sum + i.feesEstimated, 0);
  
  // Assume removed installments would migrate to lower installments with lower fees
  const avgLowInstallmentFeeRate = installmentsKept.length > 0
    ? installmentsKept.reduce((sum, i) => sum + i.feesPct * i.revenue, 0) / 
      installmentsKept.reduce((sum, i) => sum + i.revenue, 0)
    : 5;
  
  const projectedFeesFromMigrated = (revenueFromRemoved * avgLowInstallmentFeeRate) / 100;
  const currentProjectedFees = totalCardFees - feesFromRemoved + projectedFeesFromMigrated;
  const savings = totalCardFees - currentProjectedFees;

  const handleCalculateWithAI = async () => {
    if (byInstallments.length === 0) {
      toast.error("Não há dados suficientes para análise");
      return;
    }

    setIsLoadingAI(true);
    setAiRecommendation(null);

    try {
      const { data: result, error } = await supabase.functions.invoke("simulate-card-installments", {
        body: {
          totalCardRevenue,
          totalCardFees,
          cardShare,
          byInstallments: byInstallments.map(i => ({
            installments: i.installments,
            ordersCount: i.ordersCount,
            revenue: i.revenue,
            feesEstimated: i.feesEstimated,
            feesPct: i.feesPct,
            customerPaidInterest: i.customerPaidInterest,
          })),
        },
      });

      if (error) throw error;

      if (result.error) {
        throw new Error(result.error);
      }

      setAiRecommendation(result);
      
      // Update slider to recommended max
      if (result.recommended_max_installments) {
        setTargetMaxInstallments(result.recommended_max_installments);
      }

      toast.success("Análise concluída!");
    } catch (err) {
      console.error("AI simulation error:", err);
      toast.error("Erro ao calcular recomendação. Tente novamente.");
    } finally {
      setIsLoadingAI(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-primary" />
          <CardTitle className="text-base">Simulador de Parcelamento</CardTitle>
        </div>
        <CardDescription>
          Simule economia limitando número de parcelas
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Current vs Target */}
        <div className="flex items-center justify-center gap-4">
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Máx. Atual</p>
            <Badge variant="secondary" className="text-lg px-3 py-1">
              {currentMaxInstallments}x
            </Badge>
          </div>
          <ArrowRight className="h-5 w-5 text-muted-foreground" />
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Nova Limite</p>
            <Badge variant="default" className="text-lg px-3 py-1">
              {targetMaxInstallments}x
            </Badge>
          </div>
        </div>

        {/* Slider */}
        <div className="space-y-2">
          <Slider
            value={[targetMaxInstallments]}
            onValueChange={([value]) => setTargetMaxInstallments(value)}
            min={1}
            max={12}
            step={1}
            className="w-full"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>1x</span>
            <span>6x</span>
            <span>12x</span>
          </div>
        </div>

        {/* Results */}
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-lg border p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Taxas Atuais</p>
            <p className="text-xl font-bold text-destructive">
              {formatCurrency(totalCardFees)}
            </p>
          </div>
          <div className="rounded-lg border p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Taxas Projetadas</p>
            <p className="text-xl font-bold text-primary">
              {formatCurrency(currentProjectedFees)}
            </p>
          </div>
        </div>

        {/* Savings */}
        {savings > 0 && (
          <div className="rounded-lg bg-primary/10 border border-primary/20 p-4 text-center">
            <div className="flex items-center justify-center gap-2 mb-1">
              <TrendingDown className="h-4 w-4 text-primary" />
              <span className="text-sm text-muted-foreground">Economia Estimada</span>
            </div>
            <p className="text-2xl font-bold text-primary">
              {formatCurrency(savings)}
            </p>
            <p className="text-sm text-muted-foreground">
              Assumindo migração para parcelas menores
            </p>
          </div>
        )}

        {savings <= 0 && (
          <div className="rounded-lg bg-muted/50 p-4 text-center">
            <p className="text-sm text-muted-foreground">
              Reduza o limite de parcelas para ver a economia potencial
            </p>
          </div>
        )}

        {/* AI Recommendation Section */}
        <div className="border-t pt-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Recomendação IA</span>
            </div>
            <Button 
              size="sm" 
              variant="outline" 
              onClick={handleCalculateWithAI}
              disabled={isLoadingAI || byInstallments.length === 0}
            >
              {isLoadingAI ? (
                <>
                  <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                  Analisando...
                </>
              ) : (
                <>
                  <Sparkles className="h-3 w-3 mr-1" />
                  Analisar parcelas
                </>
              )}
            </Button>
          </div>

          {aiRecommendation && (
            <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="text-center">
                  <p className="text-xs text-muted-foreground">Máx. Recomendado</p>
                  <p className="text-lg font-bold text-primary">
                    {aiRecommendation.recommended_max_installments}x
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-muted-foreground">Economia Projetada</p>
                  <p className="text-lg font-bold text-primary">
                    {formatCurrency(aiRecommendation.projected_savings)}
                  </p>
                </div>
              </div>
              
              {aiRecommendation.high_cost_installments?.length > 0 && (
                <div className="pt-2 border-t">
                  <p className="text-xs text-muted-foreground mb-2">Parcelas com alta taxa:</p>
                  <div className="flex flex-wrap gap-2">
                    {aiRecommendation.high_cost_installments.map((item) => (
                      <Badge key={item.installments} variant="destructive" className="text-xs">
                        {item.installments}x: {formatPercent(item.fee_pct)} ({formatPercent(item.share)} share)
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              
              <div className="pt-2 border-t">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant={
                    aiRecommendation.confidence === "alta" ? "default" :
                    aiRecommendation.confidence === "média" ? "secondary" : "outline"
                  }>
                    Confiança: {aiRecommendation.confidence}
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground prose prose-sm max-w-none">
                  <ReactMarkdown>{aiRecommendation.explanation}</ReactMarkdown>
                </div>
                {aiRecommendation.interest_pass_recommendation && (
                  <div className="mt-2 p-2 bg-primary/5 rounded text-xs">
                    <strong>💡 Repasse de juros:</strong> {aiRecommendation.interest_pass_recommendation}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Tips */}
        <div className="text-xs text-muted-foreground space-y-1 border-t pt-4">
          <p>💡 <strong>Como reduzir taxas de cartão:</strong></p>
          <ul className="list-disc list-inside pl-2 space-y-0.5">
            <li>Limite máximo de parcelas sem juros (ex: até 6x)</li>
            <li>Repasse juros para cliente em parcelas longas</li>
            <li>Negocie taxas melhores com gateway</li>
            <li>Incentive pagamento à vista ou Pix</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
