import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, TrendingDown, Coins } from "lucide-react";
import { PaymentSummary, usePaymentFeesSimulator } from "@/hooks/usePaymentFees";

interface FeesSimulatorProps {
  data: { byPaymentMethod: PaymentSummary[] } | undefined;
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

export function FeesSimulator({ data }: FeesSimulatorProps) {
  const [targetPixShare, setTargetPixShare] = useState(50);
  
  const simulation = usePaymentFeesSimulator(data, targetPixShare);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Coins className="h-5 w-5 text-primary" />
          <CardTitle className="text-base">Simulador: E se aumentar Pix share?</CardTitle>
        </div>
        <CardDescription>
          Arraste o slider para simular economia com maior adoção de Pix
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

        {/* Tips */}
        <div className="text-xs text-muted-foreground space-y-1">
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
