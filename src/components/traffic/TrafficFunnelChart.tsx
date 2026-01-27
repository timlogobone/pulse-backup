import React from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { FunnelData } from "@/hooks/useTrafficAnalysis";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Users, Eye, ShoppingCart, CreditCard, CheckCircle, ArrowDown, Info } from "lucide-react";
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
  userToViewItem: { min: 15, max: 35, label: "Usuário → View Item" },
  viewItemToCart: { min: 8, max: 20, label: "View Item → Carrinho" },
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

function getStatusColor(status: BenchmarkStatus): string {
  if (status === "success") return "text-success";
  if (status === "destructive") return "text-destructive";
  return "text-warning";
}

function getStatusBg(status: BenchmarkStatus): string {
  if (status === "success") return "bg-success/15 border-success/30";
  if (status === "destructive") return "bg-destructive/15 border-destructive/30";
  return "bg-warning/15 border-warning/30";
}

interface FunnelStage {
  label: string;
  value: number;
  icon: React.ReactNode;
  colorClass: string;
  bgClass: string;
}

interface ConversionBadge {
  rate: number;
  benchmark: { min: number; max: number; label: string };
  dropCount: number;
}

export function TrafficFunnelChart({ data, isLoading }: TrafficFunnelChartProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Funil de Conversão</CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[450px] w-full" />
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
          <div className="flex items-center justify-center h-[450px] text-muted-foreground">
            Sem dados de funil disponíveis.
          </div>
        </CardContent>
      </Card>
    );
  }

  // Use users as top level
  const topValue = data.users > 0 ? data.users : data.sessions;
  
  // Global conversion rate
  const globalConversionRate = topValue > 0 ? (data.purchase / topValue) * 100 : 0;

  // Define funnel stages
  const stages: FunnelStage[] = [
    { 
      label: "Usuários", 
      value: topValue, 
      icon: <Users className="h-5 w-5" />,
      colorClass: "text-primary",
      bgClass: "bg-primary/20 border-primary/40",
    },
    { 
      label: "View Item", 
      value: data.viewItem, 
      icon: <Eye className="h-5 w-5" />,
      colorClass: "text-blue-400",
      bgClass: "bg-blue-500/15 border-blue-500/30",
    },
    { 
      label: "Add to Cart", 
      value: data.addToCart, 
      icon: <ShoppingCart className="h-5 w-5" />,
      colorClass: "text-amber-400",
      bgClass: "bg-amber-500/15 border-amber-500/30",
    },
    { 
      label: "Checkout", 
      value: data.checkout, 
      icon: <CreditCard className="h-5 w-5" />,
      colorClass: "text-purple-400",
      bgClass: "bg-purple-500/15 border-purple-500/30",
    },
    { 
      label: "Compras (Pagos)", 
      value: data.purchase, 
      icon: <CheckCircle className="h-5 w-5" />,
      colorClass: "text-success",
      bgClass: "bg-success/15 border-success/30",
    },
  ];

  // Calculate conversions between stages
  const conversions: ConversionBadge[] = [
    {
      rate: topValue > 0 ? (data.viewItem / topValue) * 100 : 0,
      benchmark: BENCHMARKS.userToViewItem,
      dropCount: topValue - data.viewItem,
    },
    {
      rate: data.viewItem > 0 ? (data.addToCart / data.viewItem) * 100 : 0,
      benchmark: BENCHMARKS.viewItemToCart,
      dropCount: data.viewItem - data.addToCart,
    },
    {
      rate: data.addToCart > 0 ? (data.checkout / data.addToCart) * 100 : 0,
      benchmark: BENCHMARKS.cartToCheckout,
      dropCount: data.addToCart - data.checkout,
    },
    {
      rate: data.checkout > 0 ? (data.purchase / data.checkout) * 100 : 0,
      benchmark: BENCHMARKS.checkoutToPurchase,
      dropCount: data.checkout - data.purchase,
    },
  ];

  // Calculate widths proportionally (min 25% for visibility)
  const calculateWidth = (value: number) => {
    if (topValue === 0) return 25;
    return Math.max(25, (value / topValue) * 100);
  };

  const FUNNEL_TOOLTIP = "Visualiza a jornada do usuário desde a entrada no site até a compra. Cada etapa mostra a taxa de conversão com benchmark do mercado (verde = acima, amarelo = na média, vermelho = abaixo).";

  return (
    <TooltipProvider>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Funil de Conversão</CardTitle>
              <CardDescription>Jornada do usuário do site até a compra paga</CardDescription>
            </div>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-4 w-4 text-muted-foreground/50 hover:text-muted-foreground cursor-help" />
              </TooltipTrigger>
              <TooltipContent side="left" className="max-w-xs">
                <p className="text-sm">{FUNNEL_TOOLTIP}</p>
              </TooltipContent>
            </Tooltip>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Global Conversion Summary */}
          <div className="flex items-center justify-between p-4 bg-gradient-to-r from-primary/10 to-success/10 rounded-lg border border-primary/20">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-full bg-primary/20 flex items-center justify-center">
                <CheckCircle className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Conversão Total</p>
                <p className="text-3xl font-bold tabular-nums text-primary">
                  {globalConversionRate.toFixed(2)}%
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">
                {formatNumber(topValue)} usuários
              </p>
              <p className="text-xl font-semibold tabular-nums text-success">
                {formatNumber(data.purchase)} compras
              </p>
            </div>
          </div>

          {/* Funnel Visualization */}
          <div className="relative py-4">
            {stages.map((stage, index) => (
              <React.Fragment key={stage.label}>
                {/* Stage Bar - Trapezoid-like with centered narrowing */}
                <div className="flex justify-center mb-1">
                  <div 
                    className={cn(
                      "relative flex items-center justify-between px-4 py-4 rounded-lg border-2 transition-all hover:scale-[1.02]",
                      stage.bgClass
                    )}
                    style={{ 
                      width: `${calculateWidth(stage.value)}%`,
                      minWidth: "200px",
                    }}
                  >
                    {/* Icon and Label */}
                    <div className="flex items-center gap-3">
                      <div className={cn("shrink-0", stage.colorClass)}>
                        {stage.icon}
                      </div>
                      <span className="text-sm font-medium">{stage.label}</span>
                    </div>
                    
                    {/* Value */}
                    <span className={cn("text-xl font-bold tabular-nums", stage.colorClass)}>
                      {formatNumber(stage.value)}
                    </span>
                  </div>
                </div>
                
                {/* Conversion Arrow + Badge between stages */}
                {index < stages.length - 1 && (
                  <div className="flex items-center justify-center py-2 gap-4">
                    {/* Left: Drop count */}
                    <div className="text-xs text-muted-foreground/70 w-24 text-right">
                      {conversions[index].dropCount > 0 && (
                        <span>-{formatNumber(conversions[index].dropCount)}</span>
                      )}
                    </div>
                    
                    {/* Center: Arrow + Conversion Badge */}
                    <div className="flex flex-col items-center gap-1">
                      <ArrowDown className="h-4 w-4 text-muted-foreground/50" />
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className={cn(
                            "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold cursor-help border",
                            getStatusBg(getStatus(conversions[index].rate, conversions[index].benchmark))
                          )}>
                            <span className={cn(
                              "tabular-nums",
                              getStatusColor(getStatus(conversions[index].rate, conversions[index].benchmark))
                            )}>
                              {conversions[index].rate.toFixed(1)}%
                            </span>
                          </div>
                        </TooltipTrigger>
                        <TooltipContent side="right" className="max-w-[220px]">
                          <div className="space-y-2">
                            <p className="font-medium">{conversions[index].benchmark.label}</p>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Info className="h-3 w-3 shrink-0" />
                              <span>Benchmark: {conversions[index].benchmark.min}% - {conversions[index].benchmark.max}%</span>
                            </div>
                            <div className={cn(
                              "text-xs font-medium",
                              getStatusColor(getStatus(conversions[index].rate, conversions[index].benchmark))
                            )}>
                              {getStatus(conversions[index].rate, conversions[index].benchmark) === "success" && "✓ Acima da média"}
                              {getStatus(conversions[index].rate, conversions[index].benchmark) === "warning" && "○ Na média"}
                              {getStatus(conversions[index].rate, conversions[index].benchmark) === "destructive" && "✗ Abaixo da média"}
                            </div>
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    </div>
                    
                    {/* Right: Stage label */}
                    <div className="text-xs text-muted-foreground/70 w-24">
                      {conversions[index].benchmark.label.split(" → ")[1]}
                    </div>
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>

          {/* Legend */}
          <div className="flex items-center justify-center gap-6 pt-2 text-xs text-muted-foreground border-t border-border/50">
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
