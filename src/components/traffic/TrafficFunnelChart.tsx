import React from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { FunnelData } from "@/hooks/useTrafficAnalysis";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus, ChevronDown, Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface TrafficFunnelChartProps {
  data: FunnelData | null;
  isLoading: boolean;
}

const BENCHMARKS = {
  sessionToCart: { min: 4, max: 8, label: "Sessão → Carrinho" },
  cartToCheckout: { min: 38, max: 56, label: "Carrinho → Checkout" },
  checkoutToPurchase: { min: 55, max: 82, label: "Checkout → Compra" },
};

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR").format(Math.round(value));
}

type BenchmarkStatus = "success" | "destructive" | "warning";

function getStatus(value: number, benchmark: { min: number; max: number }): BenchmarkStatus {
  if (value >= benchmark.max) return "success";
  if (value < benchmark.min) return "destructive";
  return "warning";
}

function getStatusLabel(status: BenchmarkStatus): string {
  if (status === "success") return "Acima da média";
  if (status === "destructive") return "Abaixo da média";
  return "Na média";
}

function StatusIcon({ status }: { status: BenchmarkStatus }) {
  if (status === "success") return <TrendingUp className="h-3.5 w-3.5" />;
  if (status === "destructive") return <TrendingDown className="h-3.5 w-3.5" />;
  return <Minus className="h-3.5 w-3.5" />;
}

function getBadgeClasses(status: BenchmarkStatus): string {
  if (status === "success") return "bg-success/15 text-success border-success/30 hover:bg-success/20";
  if (status === "destructive") return "bg-destructive/15 text-destructive border-destructive/30 hover:bg-destructive/20";
  return "bg-warning/15 text-warning border-warning/30 hover:bg-warning/20";
}

export function TrafficFunnelChart({ data, isLoading }: TrafficFunnelChartProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Funil de Conversão</CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[350px] w-full" />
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
          <div className="flex items-center justify-center h-[350px] text-muted-foreground">
            Sem dados de funil disponíveis.
          </div>
        </CardContent>
      </Card>
    );
  }

  // Use users as top level, fallback to sessions if users not available
  const topValue = data.users > 0 ? data.users : data.sessions;
  const topLabel = data.users > 0 ? "Usuários" : "Sessões";
  
  // Calculate widths proportionally (min 15% for visibility)
  const calculateWidth = (value: number) => {
    if (topValue === 0) return 15;
    return Math.max(15, (value / topValue) * 100);
  };

  // Global conversion rate
  const globalConversionRate = topValue > 0 ? (data.purchase / topValue) * 100 : 0;

  // Stage data
  const stages = [
    { 
      label: topLabel, 
      value: topValue, 
      width: 100,
    },
    { 
      label: "Add to Cart", 
      value: data.addToCart, 
      width: calculateWidth(data.addToCart),
      conversionRate: topValue > 0 ? (data.addToCart / topValue) * 100 : 0,
      conversionLabel: `${topLabel} → Carrinho`,
      benchmark: BENCHMARKS.sessionToCart,
    },
    { 
      label: "Checkout", 
      value: data.checkout, 
      width: calculateWidth(data.checkout),
      conversionRate: data.addToCart > 0 ? (data.checkout / data.addToCart) * 100 : 0,
      conversionLabel: "Carrinho → Checkout",
      benchmark: BENCHMARKS.cartToCheckout,
    },
    { 
      label: "Compras", 
      value: data.purchase, 
      width: calculateWidth(data.purchase),
      conversionRate: data.checkout > 0 ? (data.purchase / data.checkout) * 100 : 0,
      conversionLabel: "Checkout → Compra",
      benchmark: BENCHMARKS.checkoutToPurchase,
    },
  ];

  return (
    <TooltipProvider>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Funil de Conversão</CardTitle>
          <CardDescription>Jornada do usuário com benchmarks de mercado</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Global Conversion Summary */}
          <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg border border-border/50">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Conversão Total ({topLabel} → Compra)</p>
                <p className="text-2xl font-bold tabular-nums">
                  {globalConversionRate.toFixed(2)}%
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">De {formatNumber(topValue)} {topLabel.toLowerCase()}</p>
              <p className="text-lg font-semibold tabular-nums">{formatNumber(data.purchase)} compras</p>
            </div>
          </div>

          {/* Funnel Stages */}
          <div className="space-y-1">
            {stages.map((stage, index) => (
              <React.Fragment key={stage.label}>
                {/* Stage Bar */}
                <div 
                  className={cn(
                    "relative h-14 flex items-center justify-between px-4 rounded-lg transition-all",
                    index === 0 ? "bg-primary/20 border border-primary/30" : "bg-primary/10 border border-primary/20"
                  )}
                  style={{ 
                    width: `${stage.width}%`,
                    marginLeft: `${(100 - stage.width) / 2}%`,
                  }}
                >
                  <span className="text-sm font-medium truncate">{stage.label}</span>
                  <span className="text-lg font-bold tabular-nums">{formatNumber(stage.value)}</span>
                </div>
                
                {/* Conversion Badge between stages */}
                {index < stages.length - 1 && stages[index + 1].conversionRate !== undefined && (
                  <div className="flex justify-center py-2">
                    <div className="flex flex-col items-center gap-1">
                      <ChevronDown className="h-4 w-4 text-muted-foreground/50" />
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className={cn(
                            "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium cursor-help border",
                            getBadgeClasses(getStatus(stages[index + 1].conversionRate!, stages[index + 1].benchmark!))
                          )}>
                            <StatusIcon status={getStatus(stages[index + 1].conversionRate!, stages[index + 1].benchmark!)} />
                            <span className="tabular-nums">{stages[index + 1].conversionRate!.toFixed(2)}%</span>
                          </div>
                        </TooltipTrigger>
                        <TooltipContent side="right" className="max-w-[200px]">
                          <div className="space-y-1.5">
                            <p className="font-medium">{stages[index + 1].conversionLabel}</p>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Info className="h-3 w-3" />
                              <span>Benchmark: {stages[index + 1].benchmark!.min}% - {stages[index + 1].benchmark!.max}%</span>
                            </div>
                            <p className={cn(
                              "text-xs font-medium",
                              getStatus(stages[index + 1].conversionRate!, stages[index + 1].benchmark!) === "success" && "text-success",
                              getStatus(stages[index + 1].conversionRate!, stages[index + 1].benchmark!) === "destructive" && "text-destructive",
                              getStatus(stages[index + 1].conversionRate!, stages[index + 1].benchmark!) === "warning" && "text-warning",
                            )}>
                              {getStatusLabel(getStatus(stages[index + 1].conversionRate!, stages[index + 1].benchmark!))}
                            </p>
                          </div>
                        </TooltipContent>
                      </Tooltip>
                      <span className="text-xs text-muted-foreground">{stages[index + 1].conversionLabel}</span>
                    </div>
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>

          {/* Legend */}
          <div className="flex items-center justify-center gap-6 pt-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <div className="h-2.5 w-2.5 rounded-full bg-success" />
              <span>Acima da média</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-2.5 w-2.5 rounded-full bg-warning" />
              <span>Na média</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-2.5 w-2.5 rounded-full bg-destructive" />
              <span>Abaixo da média</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
