import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowRight, TrendingDown, Coins, Sparkles, Loader2 } from "lucide-react";
import { PaymentSummary, usePaymentFeesSimulator } from "@/hooks/usePaymentFees";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";

interface FeesSimulatorProps {
  data: { byPaymentMethod: PaymentSummary[] } | undefined;
}

interface AIRecommendation {
  recommended_discount_pct: number;
  break_even_discount_pct: number;
  projected_pix_share: number;
  projected_migration_pp: number;
  projected_monthly_savings: number;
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

export function FeesSimulator({ data }: FeesSimulatorProps) {
  const [targetPixShare, setTargetPixShare] = useState(50);
  const [isLoadingAI, setIsLoadingAI] = useState(false);
  const [aiRecommendation, setAiRecommendation] = useState<AIRecommendation | null>(null);
  
  const simulation = usePaymentFeesSimulator(data, targetPixShare);

  const handleCalculateWithAI = async () => {
    if (!data?.byPaymentMethod?.length) {
      toast.error("Não há dados suficientes para análise");
      return;
    }

    setIsLoadingAI(true);
    setAiRecommendation(null);

    try {
      const avgTicket = data.byPaymentMethod.reduce((sum, m) => sum + m.avgTicket * m.ordersCount, 0) / 
        data.byPaymentMethod.reduce((sum, m) => sum + m.ordersCount, 0) || 0;

      const { data: result, error } = await supabase.functions.invoke("simulate-pix-discount", {
        body: {
          totalRevenue: simulation.totalRevenue,
          currentPixShare: simulation.currentPixShare,
          currentCardShare: simulation.currentCardShare,
          avgPixFeeRate: simulation.avgPixFeeRate,
          avgCardFeeRate: simulation.avgCardFeeRate,
          avgTicket,
        },
      });

      if (error) throw error;

      if (result.error) {
        throw new Error(result.error);
      }

      setAiRecommendation(result);
      
      // Update slider to recommended share
      if (result.projected_pix_share) {
        setTargetPixShare(Math.round(result.projected_pix_share));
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
          <Coins className="h-5 w-5 text-primary" />
          <CardTitle className="text-base">Simulador de Share Pix</CardTitle>
        </div>
        <CardDescription>
          Simule economia aumentando a adoção de Pix
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Current vs Target */}
        <div className="flex items-center justify-center gap-4">
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Share Atual PIX</p>
            <Badge variant="secondary" className="text-lg px-3 py-1">
              {formatPercent(simulation.currentPixShare)}
            </Badge>
          </div>
          <ArrowRight className="h-5 w-5 text-muted-foreground" />
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Meta PIX</p>
            <Badge variant="default" className="text-lg px-3 py-1">
              {formatPercent(targetPixShare)}
            </Badge>
          </div>
        </div>

        {/* Slider */}
        <div className="space-y-2">
          <Slider
            value={[targetPixShare]}
            onValueChange={([value]) => setTargetPixShare(value)}
            min={0}
            max={100}
            step={5}
            className="w-full"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>0%</span>
            <span>50%</span>
            <span>100%</span>
          </div>
        </div>

        {/* Results */}
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-lg border p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Taxas Atuais</p>
            <p className="text-xl font-bold text-destructive">
              {formatCurrency(simulation.currentFees)}
            </p>
          </div>
          <div className="rounded-lg border p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Taxas Projetadas</p>
            <p className="text-xl font-bold text-primary">
              {formatCurrency(simulation.projectedFees)}
            </p>
          </div>
        </div>

        {/* Savings */}
        {simulation.savings > 0 && (
          <div className="rounded-lg bg-primary/10 border border-primary/20 p-4 text-center">
            <div className="flex items-center justify-center gap-2 mb-1">
              <TrendingDown className="h-4 w-4 text-primary" />
              <span className="text-sm text-muted-foreground">Economia Estimada</span>
            </div>
            <p className="text-2xl font-bold text-primary">
              {formatCurrency(simulation.savings)}
            </p>
            <p className="text-sm text-muted-foreground">
              {formatPercent(simulation.savingsPct)} de redução nas taxas
            </p>
          </div>
        )}

        {simulation.savings <= 0 && targetPixShare <= simulation.currentPixShare && (
          <div className="rounded-lg bg-muted/50 p-4 text-center">
            <p className="text-sm text-muted-foreground">
              Aumente o share de Pix para ver a economia potencial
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
              disabled={isLoadingAI || !data?.byPaymentMethod?.length}
            >
              {isLoadingAI ? (
                <>
                  <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                  Analisando...
                </>
              ) : (
                <>
                  <Sparkles className="h-3 w-3 mr-1" />
                  Calcular desconto ideal
                </>
              )}
            </Button>
          </div>

          {aiRecommendation && (
            <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="text-center">
                  <p className="text-xs text-muted-foreground">Desconto Recomendado</p>
                  <p className="text-lg font-bold text-primary">
                    {aiRecommendation.recommended_discount_pct.toFixed(1)}%
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-muted-foreground">Break-even</p>
                  <p className="text-lg font-bold">
                    {aiRecommendation.break_even_discount_pct.toFixed(1)}%
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-muted-foreground">Share Projetado</p>
                  <p className="text-lg font-bold">
                    {aiRecommendation.projected_pix_share.toFixed(0)}%
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-muted-foreground">Economia Mensal</p>
                  <p className="text-lg font-bold text-primary">
                    {formatCurrency(aiRecommendation.projected_monthly_savings)}
                  </p>
                </div>
              </div>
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
              </div>
            </div>
          )}
        </div>

        {/* Tips */}
        <div className="text-xs text-muted-foreground space-y-1 border-t pt-4">
          <p>💡 <strong>Como aumentar Pix share:</strong></p>
          <ul className="list-disc list-inside pl-2 space-y-0.5">
            <li>Ofereça desconto exclusivo para Pix (ex: 5% off)</li>
            <li>Destaque a opção Pix no checkout</li>
            <li>Comunique a economia para o cliente</li>
            <li>Reduza número máximo de parcelas sem juros</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
