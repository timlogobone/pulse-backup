import React from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { FunnelData } from "@/hooks/useTrafficAnalysis";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface TrafficFunnelChartProps {
  data: FunnelData | null;
  isLoading: boolean;
}

const BENCHMARKS = {
  sessionToCart: { min: 4, max: 8, label: "Sessão → Add to Cart" },
  cartToCheckout: { min: 38, max: 56, label: "Add to Cart → Checkout" },
  checkoutToPurchase: { min: 55, max: 82, label: "Checkout → Compra" },
};

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR").format(Math.round(value));
}

function getStatusColor(value: number, benchmark: { min: number; max: number }): "success" | "destructive" | "warning" {
  if (value >= benchmark.max) return "success";
  if (value < benchmark.min) return "destructive";
  return "warning";
}

function StatusIcon({ status }: { status: "success" | "destructive" | "warning" }) {
  if (status === "success") return <TrendingUp className="h-4 w-4 text-success" />;
  if (status === "destructive") return <TrendingDown className="h-4 w-4 text-destructive" />;
  return <Minus className="h-4 w-4 text-warning" />;
}

export function TrafficFunnelChart({ data, isLoading }: TrafficFunnelChartProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Funil de Conversão</CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[400px] w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Funil de Conversão</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-[400px] text-muted-foreground">
            Sem dados de funil disponíveis.
          </div>
        </CardContent>
      </Card>
    );
  }

  // Use users as top level, fallback to sessions if users not available
  const topValue = data.users > 0 ? data.users : data.sessions;
  const topLabel = data.users > 0 ? "Usuários" : "Sessões";
  const maxValue = topValue || 1;
  
  const stages = [
    { 
      label: topLabel, 
      value: topValue, 
      pct: 100,
      width: 100,
    },
    { 
      label: "Sessões c/ Add to Cart", 
      value: data.addToCart, 
      pct: topValue > 0 ? (data.addToCart / topValue) * 100 : 0,
      width: topValue > 0 ? Math.max(20, (data.addToCart / maxValue) * 100) : 20,
      rate: topValue > 0 ? (data.addToCart / topValue) * 100 : 0,
      benchmark: BENCHMARKS.sessionToCart,
      conversionLabel: `${topLabel}→Carrinho`,
    },
    { 
      label: "Sessões c/ Checkout", 
      value: data.checkout, 
      pct: data.addToCart > 0 ? (data.checkout / data.addToCart) * 100 : 0,
      width: topValue > 0 ? Math.max(15, (data.checkout / maxValue) * 100) : 15,
      rate: data.addToCart > 0 ? (data.checkout / data.addToCart) * 100 : 0,
      benchmark: BENCHMARKS.cartToCheckout,
      conversionLabel: "Carrinho→Checkout",
    },
    { 
      label: "Compras Concluídas", 
      value: data.purchase, 
      pct: data.checkout > 0 ? (data.purchase / data.checkout) * 100 : 0,
      width: topValue > 0 ? Math.max(10, (data.purchase / maxValue) * 100) : 10,
      rate: data.checkout > 0 ? (data.purchase / data.checkout) * 100 : 0,
      benchmark: BENCHMARKS.checkoutToPurchase,
      conversionLabel: "Checkout→Compra",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Funil de Conversão</CardTitle>
        <CardDescription>Visualize a jornada do cliente com benchmarks de mercado</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Funnel Visualization */}
          <div className="lg:col-span-2 space-y-3">
            {stages.map((stage, index) => (
              <div key={stage.label} className="relative">
                <div 
                  className={cn(
                    "relative h-16 flex items-center justify-between px-4 rounded-lg transition-all",
                    index === 0 ? "bg-primary/20" : "bg-primary/10"
                  )}
                  style={{ 
                    width: `${stage.width}%`,
                    marginLeft: `${(100 - stage.width) / 2}%`,
                  }}
                >
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">{stage.label}</span>
                    <span className="text-lg font-bold tabular-nums">{formatNumber(stage.value)}</span>
                  </div>
                  {stage.rate !== undefined && stage.benchmark && (
                    <div className="flex items-center gap-2">
                      <span className={cn(
                        "text-sm font-medium",
                        getStatusColor(stage.rate, stage.benchmark) === "success" && "text-success",
                        getStatusColor(stage.rate, stage.benchmark) === "destructive" && "text-destructive",
                        getStatusColor(stage.rate, stage.benchmark) === "warning" && "text-warning",
                      )}>
                        {stage.rate.toFixed(2)}%
                      </span>
                      <StatusIcon status={getStatusColor(stage.rate, stage.benchmark)} />
                    </div>
                  )}
                </div>
                {index < stages.length - 1 && (
                  <div className="flex flex-col items-center py-1">
                    <div className="h-2 w-0.5 bg-border/50" />
                    {stages[index + 1]?.conversionLabel && stages[index + 1]?.rate !== undefined && (
                      <div className={cn(
                        "flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium",
                        stages[index + 1]?.benchmark && getStatusColor(stages[index + 1].rate!, stages[index + 1].benchmark!) === "success" && "bg-success/10 text-success",
                        stages[index + 1]?.benchmark && getStatusColor(stages[index + 1].rate!, stages[index + 1].benchmark!) === "destructive" && "bg-destructive/10 text-destructive",
                        stages[index + 1]?.benchmark && getStatusColor(stages[index + 1].rate!, stages[index + 1].benchmark!) === "warning" && "bg-warning/10 text-warning",
                      )}>
                        <span>{stages[index + 1].conversionLabel}:</span>
                        <span className="font-bold tabular-nums">{stages[index + 1].rate!.toFixed(2)}%</span>
                        {stages[index + 1]?.benchmark && (
                          <StatusIcon status={getStatusColor(stages[index + 1].rate!, stages[index + 1].benchmark!)} />
                        )}
                      </div>
                    )}
                    <div className="h-2 w-0.5 bg-border/50" />
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Benchmark Reference */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-muted-foreground">Benchmarks de Mercado</h4>
            <div className="space-y-3">
              {Object.entries(BENCHMARKS).map(([key, benchmark]) => (
                <div key={key} className="p-3 rounded-lg bg-muted/30 border border-border/50">
                  <p className="text-xs text-muted-foreground mb-1">{benchmark.label}</p>
                  <p className="text-sm font-medium">{benchmark.min}% - {benchmark.max}%</p>
                </div>
              ))}
            </div>
            <div className="space-y-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-3 w-3 text-success" />
                <span>Acima da média</span>
              </div>
              <div className="flex items-center gap-2">
                <Minus className="h-3 w-3 text-warning" />
                <span>Dentro da faixa</span>
              </div>
              <div className="flex items-center gap-2">
                <TrendingDown className="h-3 w-3 text-destructive" />
                <span>Abaixo da média</span>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
