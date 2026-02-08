import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TrendingDown, CreditCard, Sparkles, Loader2, CheckCircle2, XCircle } from "lucide-react";
import { InstallmentSummary, useCardAbsorptionSimulator } from "@/hooks/usePaymentFees";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface FeesCardSimulatorProps {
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
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

export function FeesCardSimulator({ byInstallments }: FeesCardSimulatorProps) {
  const [absorbUntil, setAbsorbUntil] = useState(6);
  const [isLoadingAI, setIsLoadingAI] = useState(false);
  const [aiRecommendation, setAiRecommendation] = useState<AIRecommendation | null>(null);
  
  const simulation = useCardAbsorptionSimulator(byInstallments, absorbUntil);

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
          totalCardRevenue: simulation.totalCardRevenue,
          totalCardFees: simulation.totalCardFees,
          cardShare: 100,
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
      if (result.error) throw new Error(result.error);

      setAiRecommendation(result);
      
      if (result.recommended_max_installments) {
        setAbsorbUntil(result.recommended_max_installments);
      }

      toast.success("Análise concluída!");
    } catch (err) {
      console.error("AI simulation error:", err);
      toast.error("Erro ao calcular recomendação. Tente novamente.");
    } finally {
      setIsLoadingAI(false);
    }
  };

  // Filtrar cenários principais para a tabela
  const mainScenarios = simulation.scenarios.filter(s => 
    [1, 3, 6, 10, 12].includes(s.absorbUntil)
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-primary" />
          <CardTitle className="text-base">Calculadora de Absorção de Taxas</CardTitle>
        </div>
        <CardDescription>
          Simule o custo de absorver taxas por número de parcelas
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Current State */}
        <div className="grid grid-cols-2 gap-4 p-4 rounded-lg bg-muted/30 border">
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Total Taxas Cartão</p>
            <p className="text-2xl font-bold text-destructive">{formatCurrency(simulation.totalCardFees)}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Máx. Parcelas Atual</p>
            <p className="text-2xl font-bold">{simulation.currentMaxInstallments}x</p>
          </div>
        </div>

        {/* Absorption Slider */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Absorver taxas até</span>
            <Badge variant="default" className="text-lg px-3 py-1">
              {absorbUntil}x
            </Badge>
          </div>
          <Slider
            value={[absorbUntil]}
            onValueChange={([value]) => setAbsorbUntil(value)}
            min={1}
            max={12}
            step={1}
            className="w-full"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>1x (só à vista)</span>
            <span>6x</span>
            <span>12x (todas)</span>
          </div>
        </div>

        {/* Split View */}
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-lg border-2 border-destructive/30 bg-destructive/5 p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Você Absorve</p>
            <p className="text-xs text-muted-foreground">(1x a {absorbUntil}x)</p>
            <p className="text-2xl font-bold text-destructive mt-2">
              {formatCurrency(simulation.merchantAbsorbs)}
            </p>
          </div>
          <div className="rounded-lg border-2 border-primary/30 bg-primary/5 p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Cliente Paga</p>
            <p className="text-xs text-muted-foreground">({absorbUntil + 1}x a 12x)</p>
            <p className="text-2xl font-bold text-primary mt-2">
              {formatCurrency(simulation.customerPays)}
            </p>
          </div>
        </div>

        {/* Savings */}
        {simulation.savings > 0 && (
          <div className="rounded-lg bg-primary/10 border border-primary/20 p-4 text-center">
            <div className="flex items-center justify-center gap-2 mb-1">
              <TrendingDown className="h-4 w-4 text-primary" />
              <span className="text-sm text-muted-foreground">Economia vs. Absorver Todas</span>
            </div>
            <p className="text-2xl font-bold text-primary">
              {formatCurrency(simulation.savings)}
            </p>
            <p className="text-sm text-muted-foreground">
              Redução de {formatPercent((simulation.savings / simulation.currentCost) * 100)} no custo
            </p>
          </div>
        )}

        {/* Installment Breakdown */}
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[60px]">Parcela</TableHead>
                <TableHead className="text-right">Pedidos</TableHead>
                <TableHead className="text-right">Receita</TableHead>
                <TableHead className="text-right">Taxa</TableHead>
                <TableHead className="text-center w-[80px]">Quem Paga</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {simulation.byInstallment.map((item) => (
                <TableRow 
                  key={item.installments}
                  className={item.willMerchantAbsorb ? 'bg-destructive/5' : 'bg-primary/5'}
                >
                  <TableCell className="font-medium">{item.installments}x</TableCell>
                  <TableCell className="text-right">{item.ordersCount}</TableCell>
                  <TableCell className="text-right">{formatCurrency(item.revenue)}</TableCell>
                  <TableCell className="text-right">{formatCurrency(item.fees)}</TableCell>
                  <TableCell className="text-center">
                    {item.willMerchantAbsorb ? (
                      <Badge variant="destructive" className="text-xs">
                        Você
                      </Badge>
                    ) : (
                      <Badge variant="default" className="text-xs">
                        Cliente
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Scenarios Table */}
        <div className="space-y-2">
          <p className="text-sm font-medium">Cenários de Absorção</p>
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[100px]">Absorver até</TableHead>
                  <TableHead className="text-right">Custo Lojista</TableHead>
                  <TableHead className="text-right">Cliente Paga</TableHead>
                  <TableHead className="text-right">Economia</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {mainScenarios.map((scenario) => (
                  <TableRow 
                    key={scenario.absorbUntil}
                    className={absorbUntil === scenario.absorbUntil ? 'bg-muted/50' : ''}
                  >
                    <TableCell className="font-medium">{scenario.absorbUntil}x</TableCell>
                    <TableCell className="text-right text-destructive">
                      {formatCurrency(scenario.merchantAbsorbs)}
                    </TableCell>
                    <TableCell className="text-right text-primary">
                      {formatCurrency(scenario.customerPays)}
                    </TableCell>
                    <TableCell className="text-right">
                      {scenario.savingsVsAbsorbAll > 0 ? (
                        <span className="text-primary font-medium">
                          +{formatCurrency(scenario.savingsVsAbsorbAll)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">R$ 0</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* AI Recommendation Section */}
        <div className="border-t pt-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Análise IA</span>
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
                  Recomendar limite ideal
                </>
              )}
            </Button>
          </div>

          {aiRecommendation && (
            <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="text-center">
                  <p className="text-xs text-muted-foreground">Limite Recomendado</p>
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
                        {item.installments}x: {formatPercent(item.fee_pct)}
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
          <p>💡 <strong>Estratégias:</strong></p>
          <ul className="list-disc list-inside pl-2 space-y-0.5">
            <li>Absorva taxas em parcelas curtas (1x-3x) para competir com PIX</li>
            <li>Repasse juros em parcelas longas (7x+) onde o cliente já espera pagar mais</li>
            <li>Limite máximo de parcelas sem juros reduz seu custo</li>
            <li>Comunique claramente o repasse no checkout</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
