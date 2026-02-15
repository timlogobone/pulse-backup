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
  if (status === "success") return "bg-success/10 border-success/25";
  if (status === "destructive") return "bg-destructive/10 border-destructive/25";
  return "bg-warning/10 border-warning/25";
}

interface FunnelStage {
  label: string;
  value: number;
  icon: React.ReactNode;
  colorClass: string;
  gradientFrom: string;
  gradientTo: string;
}

interface ConversionBadge {
  rate: number;
  benchmark: { min: number; max: number; label: string };
  dropCount: number;
}

const FUNNEL_TOOLTIP = "Funil de conversão: cada etapa mostra a taxa com benchmark de mercado. Verde = acima da média, amarelo = dentro, vermelho = abaixo.";

export function TrafficFunnelChart({ data, isLoading }: TrafficFunnelChartProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">Funil de Conversão</CardTitle></CardHeader>
        <CardContent><Skeleton className="h-[400px] w-full" /></CardContent>
      </Card>
    );
  }

  if (!data) {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">Funil de Conversão</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-[400px] text-muted-foreground">
            Sem dados de funil disponíveis.
          </div>
        </CardContent>
      </Card>
    );
  }

  const topValue = data.users > 0 ? data.users : data.sessions;
  const globalConversionRate = topValue > 0 ? (data.purchase / topValue) * 100 : 0;

  const stages: FunnelStage[] = [
    { label: "Usuários", value: topValue, icon: <Users className="h-4 w-4" />, colorClass: "text-primary", gradientFrom: "from-primary/20", gradientTo: "to-primary/5" },
    { label: "View Item", value: data.viewItem, icon: <Eye className="h-4 w-4" />, colorClass: "text-blue-400", gradientFrom: "from-blue-500/20", gradientTo: "to-blue-500/5" },
    { label: "Add to Cart", value: data.addToCart, icon: <ShoppingCart className="h-4 w-4" />, colorClass: "text-amber-400", gradientFrom: "from-amber-500/20", gradientTo: "to-amber-500/5" },
    { label: "Checkout", value: data.checkout, icon: <CreditCard className="h-4 w-4" />, colorClass: "text-purple-400", gradientFrom: "from-purple-500/20", gradientTo: "to-purple-500/5" },
    { label: "Compras (Pagos)", value: data.purchase, icon: <CheckCircle className="h-4 w-4" />, colorClass: "text-success", gradientFrom: "from-success/20", gradientTo: "to-success/5" },
  ];

  const conversions: ConversionBadge[] = [
    { rate: topValue > 0 ? (data.viewItem / topValue) * 100 : 0, benchmark: BENCHMARKS.userToViewItem, dropCount: topValue - data.viewItem },
    { rate: data.viewItem > 0 ? (data.addToCart / data.viewItem) * 100 : 0, benchmark: BENCHMARKS.viewItemToCart, dropCount: data.viewItem - data.addToCart },
    { rate: data.addToCart > 0 ? (data.checkout / data.addToCart) * 100 : 0, benchmark: BENCHMARKS.cartToCheckout, dropCount: data.addToCart - data.checkout },
    { rate: data.checkout > 0 ? (data.purchase / data.checkout) * 100 : 0, benchmark: BENCHMARKS.checkoutToPurchase, dropCount: data.checkout - data.purchase },
  ];

  const calculateWidth = (value: number) => {
    if (topValue === 0) return 30;
    return Math.max(30, (value / topValue) * 100);
  };

  // Identify the worst step
  const validConversions = conversions.filter(c => c.rate > 0);
  const worstIdx = validConversions.length > 0
    ? conversions.indexOf([...validConversions].sort((a, b) => a.rate - b.rate)[0])
    : -1;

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
              <TooltipContent side="left" className="max-w-xs"><p className="text-sm">{FUNNEL_TOOLTIP}</p></TooltipContent>
            </Tooltip>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {/* Global Conversion Summary - compact */}
          <div className="flex items-center justify-between p-3 bg-gradient-to-r from-primary/10 to-success/10 rounded-lg border border-primary/20">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center">
                <CheckCircle className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Conversão Total</p>
                <p className="text-2xl font-bold tabular-nums text-primary">{globalConversionRate.toFixed(2)}%</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">{formatNumber(topValue)} usuários</p>
              <p className="text-lg font-semibold tabular-nums text-success">{formatNumber(data.purchase)} compras</p>
            </div>
          </div>

          {/* Funnel Visualization */}
          <div className="relative py-2">
            {stages.map((stage, index) => (
              <React.Fragment key={stage.label}>
                <div className="flex justify-center mb-0.5">
                  <div
                    className={cn(
                      "relative flex items-center justify-between px-4 py-3 rounded-md border transition-all",
                      `bg-gradient-to-r ${stage.gradientFrom} ${stage.gradientTo}`,
                      "border-border/50 hover:border-border",
                      index === worstIdx + 1 && "ring-1 ring-destructive/30",
                    )}
                    style={{ width: `${calculateWidth(stage.value)}%`, minWidth: "220px" }}
                  >
                    <div className="flex items-center gap-2">
                      <div className={cn("shrink-0", stage.colorClass)}>{stage.icon}</div>
                      <span className="text-sm font-medium">{stage.label}</span>
                    </div>
                    <span className={cn("text-lg font-bold tabular-nums", stage.colorClass)}>
                      {formatNumber(stage.value)}
                    </span>
                  </div>
                </div>

                {index < stages.length - 1 && (
                  <div className="flex items-center justify-center py-1.5 gap-3">
                    <div className="text-[11px] text-muted-foreground/60 w-20 text-right tabular-nums">
                      {conversions[index].dropCount > 0 && `-${formatNumber(conversions[index].dropCount)}`}
                    </div>
                    <div className="flex flex-col items-center gap-0.5">
                      <ArrowDown className="h-3.5 w-3.5 text-muted-foreground/40" />
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className={cn(
                            "flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold cursor-help border",
                            getStatusBg(getStatus(conversions[index].rate, conversions[index].benchmark)),
                            index === worstIdx && "ring-1 ring-destructive/40",
                          )}>
                            <span className={cn("tabular-nums", getStatusColor(getStatus(conversions[index].rate, conversions[index].benchmark)))}>
                              {conversions[index].rate.toFixed(1)}%
                            </span>
                            {index === worstIdx && (
                              <span className="text-[10px] text-destructive ml-0.5">●</span>
                            )}
                          </div>
                        </TooltipTrigger>
                        <TooltipContent side="right" className="max-w-[220px]">
                          <div className="space-y-1.5">
                            <p className="font-medium text-sm">{conversions[index].benchmark.label}</p>
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Info className="h-3 w-3 shrink-0" />
                              <span>Benchmark: {conversions[index].benchmark.min}%-{conversions[index].benchmark.max}%</span>
                            </div>
                            <p className={cn("text-xs font-medium", getStatusColor(getStatus(conversions[index].rate, conversions[index].benchmark)))}>
                              {getStatus(conversions[index].rate, conversions[index].benchmark) === "success" && "✓ Acima da média"}
                              {getStatus(conversions[index].rate, conversions[index].benchmark) === "warning" && "○ Na média"}
                              {getStatus(conversions[index].rate, conversions[index].benchmark) === "destructive" && "✗ Abaixo da média"}
                            </p>
                            {index === worstIdx && (
                              <p className="text-[11px] text-destructive">⚠ Principal gargalo do funil</p>
                            )}
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    </div>
                    <div className="text-[11px] text-muted-foreground/60 w-20">
                      {conversions[index].benchmark.label.split(" → ")[1]}
                    </div>
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>

          {/* Legend */}
          <div className="flex items-center justify-center gap-5 pt-2 text-[11px] text-muted-foreground border-t border-border/40">
            <div className="flex items-center gap-1.5"><div className="h-2 w-2 rounded-full bg-success" /><span>Acima</span></div>
            <div className="flex items-center gap-1.5"><div className="h-2 w-2 rounded-full bg-warning" /><span>Média</span></div>
            <div className="flex items-center gap-1.5"><div className="h-2 w-2 rounded-full bg-destructive" /><span>Abaixo</span></div>
            <div className="flex items-center gap-1.5"><span className="text-destructive">●</span><span>Gargalo</span></div>
          </div>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
