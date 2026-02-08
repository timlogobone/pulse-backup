import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowRight, TrendingDown, TrendingUp, Coins, Sparkles, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { PaymentSummary, usePixDiscountSimulator, PixDiscountScenario } from "@/hooks/usePaymentFees";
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
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

function ResultBadge({ value }: { value: number }) {
  if (value > 0) {
    return (
      <div className="flex items-center gap-1 text-primary">
        <CheckCircle2 className="h-4 w-4" />
        <span className="font-bold">+{formatCurrency(value)}</span>
      </div>
    );
  } else if (value < 0) {
    return (
      <div className="flex items-center gap-1 text-destructive">
        <AlertCircle className="h-4 w-4" />
        <span className="font-bold">{formatCurrency(value)}</span>
      </div>
    );
  }
  return <span className="text-muted-foreground">R$ 0</span>;
}

export function FeesSimulator({ data }: FeesSimulatorProps) {
  const [discountPct, setDiscountPct] = useState(3);
  const [elasticity] = useState(2); // pp migração por 1% desconto
  const [isLoadingAI, setIsLoadingAI] = useState(false);
  const [aiRecommendation, setAiRecommendation] = useState<AIRecommendation | null>(null);
  
  const simulation = usePixDiscountSimulator(data, discountPct, elasticity);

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
      if (result.error) throw new Error(result.error);

      setAiRecommendation(result);
      
      if (result.recommended_discount_pct) {
        setDiscountPct(Math.round(result.recommended_discount_pct));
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
    [0, 3, 5, 7, 10].includes(s.discountPct)
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Coins className="h-5 w-5 text-primary" />
          <CardTitle className="text-base">Calculadora de Desconto PIX</CardTitle>
        </div>
        <CardDescription>
          Simule o impacto financeiro de oferecer desconto no PIX
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Current State */}
        <div className="grid grid-cols-2 gap-4 p-4 rounded-lg bg-muted/30 border">
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Share PIX Atual</p>
            <p className="text-2xl font-bold">{formatPercent(simulation.currentPixShare)}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Share Cartão Atual</p>
            <p className="text-2xl font-bold">{formatPercent(simulation.currentCardShare)}</p>
          </div>
        </div>

        {/* Discount Slider */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Desconto PIX</span>
            <Badge variant="default" className="text-lg px-3 py-1">
              {discountPct}%
            </Badge>
          </div>
          <Slider
            value={[discountPct]}
            onValueChange={([value]) => setDiscountPct(value)}
            min={0}
            max={15}
            step={1}
            className="w-full"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>0%</span>
            <span className="text-primary font-medium">Break-even: {formatPercent(simulation.breakEvenDiscount)}</span>
            <span>15%</span>
          </div>
        </div>

        {/* Projection */}
        <div className="flex items-center justify-center gap-4 p-4 rounded-lg border">
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Share PIX Atual</p>
            <Badge variant="secondary" className="text-lg px-3 py-1">
              {formatPercent(simulation.currentPixShare)}
            </Badge>
          </div>
          <ArrowRight className="h-5 w-5 text-muted-foreground" />
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Share PIX Projetado</p>
            <Badge variant="default" className="text-lg px-3 py-1">
              {formatPercent(simulation.projectedPixShare)}
            </Badge>
          </div>
          <Badge variant="outline" className="ml-2">
            +{formatPercent(simulation.migrationPP)} migração
          </Badge>
        </div>

        {/* Financial Impact */}
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-lg border p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Economia de Taxas</p>
            <p className="text-xl font-bold text-primary flex items-center justify-center gap-1">
              <TrendingDown className="h-4 w-4" />
              {formatCurrency(simulation.taxSavings)}
            </p>
            <p className="text-xs text-muted-foreground">
              Taxa cartão vs PIX
            </p>
          </div>
          <div className="rounded-lg border p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Custo do Desconto</p>
            <p className="text-xl font-bold text-destructive flex items-center justify-center gap-1">
              <TrendingUp className="h-4 w-4" />
              {formatCurrency(simulation.discountCost)}
            </p>
            <p className="text-xs text-muted-foreground">
              {discountPct}% sobre receita PIX
            </p>
          </div>
        </div>

        {/* Net Result */}
        <div className={`rounded-lg p-4 text-center border-2 ${
          simulation.netResult > 0 
            ? 'bg-primary/10 border-primary/30' 
            : simulation.netResult < 0 
              ? 'bg-destructive/10 border-destructive/30'
              : 'bg-muted/30 border-muted'
        }`}>
          <p className="text-sm text-muted-foreground mb-1">Resultado Líquido</p>
          <p className={`text-3xl font-bold ${
            simulation.netResult > 0 ? 'text-primary' : 
            simulation.netResult < 0 ? 'text-destructive' : ''
          }`}>
            {simulation.netResult >= 0 ? '+' : ''}{formatCurrency(simulation.netResult)}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            {simulation.netResult > 0 
              ? '✅ Desconto vale a pena!' 
              : simulation.netResult < 0 
                ? '❌ Desconto não compensa'
                : '⚖️ Break-even'}
          </p>
        </div>

        {/* Scenarios Table */}
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[80px]">Desconto</TableHead>
                <TableHead className="text-right">Migração</TableHead>
                <TableHead className="text-right">Economia Taxa</TableHead>
                <TableHead className="text-right">Custo</TableHead>
                <TableHead className="text-right">Resultado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mainScenarios.map((scenario) => (
                <TableRow 
                  key={scenario.discountPct}
                  className={discountPct === scenario.discountPct ? 'bg-muted/50' : ''}
                >
                  <TableCell className="font-medium">{scenario.discountPct}%</TableCell>
                  <TableCell className="text-right">+{formatPercent(scenario.migrationPP)}</TableCell>
                  <TableCell className="text-right text-primary">{formatCurrency(scenario.taxSavings)}</TableCell>
                  <TableCell className="text-right text-destructive">{formatCurrency(scenario.discountCost)}</TableCell>
                  <TableCell className="text-right">
                    <ResultBadge value={scenario.netResult} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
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
                  Recomendar desconto ideal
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
                  <p className="text-xs text-muted-foreground">Economia Projetada</p>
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
          <p>💡 <strong>Como usar:</strong></p>
          <ul className="list-disc list-inside pl-2 space-y-0.5">
            <li>Elasticidade atual: cada 1% de desconto migra ~{elasticity}pp de share</li>
            <li>Desconto acima de {formatPercent(simulation.breakEvenDiscount)} gera prejuízo</li>
            <li>Considere também o efeito na conversão de vendas</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
