import React from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle,
  Target,
  DollarSign,
  Users,
  ShoppingCart,
  Percent,
  MousePointerClick,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { RegionalPerformanceData, REGION_NAMES } from "@/hooks/useRegionalAdsPerformance";

interface RegionalStateSheetProps {
  isOpen: boolean;
  onClose: () => void;
  state: RegionalPerformanceData | null;
  nationalAverages: {
    avgCac: number;
    avgCpa: number;
    avgRoas: number;
    avgMargin: number;
    avgTicket: number;
    avgConversionRate: number;
  };
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

interface MetricComparisonProps {
  label: string;
  value: number;
  nationalAvg: number;
  format: "currency" | "percent" | "multiplier";
  inverted?: boolean; // Lower is better
  icon: React.ReactNode;
}

function MetricComparison({
  label,
  value,
  nationalAvg,
  format,
  inverted = false,
  icon,
}: MetricComparisonProps) {
  const diff = nationalAvg > 0 ? ((value - nationalAvg) / nationalAvg) * 100 : 0;
  const isAbove = diff > 0;
  const isGood = inverted ? !isAbove : isAbove;

  const formatValue = (v: number) => {
    if (format === "currency") return formatCurrency(v);
    if (format === "percent") return `${v.toFixed(1)}%`;
    if (format === "multiplier") return `${v.toFixed(2)}x`;
    return v.toFixed(2);
  };

  const progressValue = Math.min(Math.abs(diff), 100);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm">
          {icon}
          <span>{label}</span>
        </div>
        <span className="font-bold tabular-nums">{formatValue(value)}</span>
      </div>
      <div className="space-y-1">
        <Progress
          value={50 + (diff > 0 ? Math.min(diff / 2, 50) : Math.max(diff / 2, -50))}
          className="h-2"
        />
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground tabular-nums">
            Média nacional: {formatValue(nationalAvg)}
          </span>
          {diff !== 0 && (
            <span className={cn(
              "flex items-center gap-1 tabular-nums",
              isGood ? "text-emerald-400" : "text-red-400"
            )}>
              {isAbove ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {Math.abs(diff).toFixed(1)}% {isAbove ? "acima" : "abaixo"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

interface ActionRecommendation {
  type: "warning" | "success" | "info";
  message: string;
}

function getRecommendations(
  state: RegionalPerformanceData,
  nationalAverages: RegionalStateSheetProps["nationalAverages"]
): ActionRecommendation[] {
  const recommendations: ActionRecommendation[] = [];

  // CAC Analysis
  if (state.cac > nationalAverages.avgCac * 1.3) {
    recommendations.push({
      type: "warning",
      message: "CAC alto: considere otimizar segmentação de público ou revisar os criativos para este estado.",
    });
  } else if (state.cac < nationalAverages.avgCac * 0.7 && state.cac > 0) {
    recommendations.push({
      type: "success",
      message: "CAC eficiente: este estado tem custo de aquisição abaixo da média. Considere aumentar o investimento.",
    });
  }

  // ROAS Analysis
  if (state.roas < 2) {
    recommendations.push({
      type: "warning",
      message: "ROAS baixo: revise os criativos e landing pages. O retorno pode não estar cobrindo os custos operacionais.",
    });
  } else if (state.roas > nationalAverages.avgRoas * 1.3) {
    recommendations.push({
      type: "success",
      message: "ROAS excelente: este estado é altamente rentável. Priorize investimentos aqui.",
    });
  }

  // Margin Analysis
  if (state.marginPct < 10) {
    recommendations.push({
      type: "warning",
      message: "Margem crítica: este estado pode estar consumindo mais do que gera. Avalie reduzir ou pausar investimento.",
    });
  } else if (state.marginPct > 30) {
    recommendations.push({
      type: "success",
      message: "Margem saudável: ótima eficiência de investimento neste estado.",
    });
  }

  // Conversion Rate
  if (state.conversionRate < nationalAverages.avgConversionRate * 0.7 && state.sessions > 100) {
    recommendations.push({
      type: "warning",
      message: "Taxa de conversão baixa: o tráfego não está convertendo bem. Revise a experiência de compra para este público.",
    });
  }

  // New Customers
  if (state.newCustomers === 0 && state.orders > 10) {
    recommendations.push({
      type: "info",
      message: "Apenas recompras: este estado não trouxe novos clientes no período. Considere campanhas de aquisição.",
    });
  }

  if (recommendations.length === 0) {
    recommendations.push({
      type: "info",
      message: "Performance dentro do esperado. Continue monitorando as métricas.",
    });
  }

  return recommendations;
}

export function RegionalStateSheet({
  isOpen,
  onClose,
  state,
  nationalAverages,
}: RegionalStateSheetProps) {
  if (!state) return null;

  const recommendations = getRecommendations(state, nationalAverages);

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Badge variant="outline" className="text-lg font-bold">
              {state.state}
            </Badge>
            <span>{state.stateName}</span>
          </SheetTitle>
          <SheetDescription>
            Região {REGION_NAMES[state.region]}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-3">
            <Card className="bg-card/50">
              <CardContent className="p-3 text-center">
                <p className="text-xs text-muted-foreground">Receita</p>
                <p className="text-lg font-bold tabular-nums">{formatCurrency(state.revenue)}</p>
              </CardContent>
            </Card>
            <Card className="bg-card/50">
              <CardContent className="p-3 text-center">
                <p className="text-xs text-muted-foreground">Pedidos</p>
                <p className="text-lg font-bold tabular-nums">{state.orders}</p>
              </CardContent>
            </Card>
            <Card className="bg-card/50">
              <CardContent className="p-3 text-center">
                <p className="text-xs text-muted-foreground">ROAS</p>
                <p className={cn(
                  "text-lg font-bold tabular-nums",
                  state.roas >= 3 ? "text-emerald-400" : state.roas >= 2 ? "text-yellow-400" : "text-red-400"
                )}>
                  {state.roas.toFixed(2)}x
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card/50">
              <CardContent className="p-3 text-center">
                <p className="text-xs text-muted-foreground">Margem</p>
                <p className={cn(
                  "text-lg font-bold tabular-nums",
                  state.marginPct <= 10 ? "text-emerald-400" : state.marginPct <= 25 ? "text-yellow-400" : "text-red-400"
                )}>
                  {state.marginPct.toFixed(1)}%
                </p>
              </CardContent>
            </Card>
          </div>

          <Separator />

          {/* Spend by Platform */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Investimento por Plataforma</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Meta Ads</span>
                <span className="font-medium tabular-nums">{formatCurrency(state.spendMeta)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Google Ads</span>
                <span className="font-medium tabular-nums">{formatCurrency(state.spendGoogle)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">TikTok Ads</span>
                <span className="font-medium tabular-nums">{formatCurrency(state.spendTiktok)}</span>
              </div>
              <Separator className="my-2" />
              <div className="flex items-center justify-between font-medium">
                <span className="text-sm">Total Estimado</span>
                <span className="tabular-nums">{formatCurrency(state.estimatedSpend)}</span>
              </div>
            </CardContent>
          </Card>

          <Separator />

          {/* Efficiency Metrics */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Métricas de Eficiência</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <MetricComparison
                label="CAC (Custo Aquisição Cliente)"
                value={state.cac}
                nationalAvg={nationalAverages.avgCac}
                format="currency"
                inverted
                icon={<Users className="h-4 w-4 text-muted-foreground" />}
              />
              <MetricComparison
                label="CPA (Custo por Pedido)"
                value={state.cpa}
                nationalAvg={nationalAverages.avgCpa}
                format="currency"
                inverted
                icon={<ShoppingCart className="h-4 w-4 text-muted-foreground" />}
              />
              <MetricComparison
                label="ROAS"
                value={state.roas}
                nationalAvg={nationalAverages.avgRoas}
                format="multiplier"
                icon={<Target className="h-4 w-4 text-muted-foreground" />}
              />
              <MetricComparison
                label="Margem"
                value={state.marginPct}
                nationalAvg={nationalAverages.avgMargin}
                format="percent"
                icon={<Percent className="h-4 w-4 text-muted-foreground" />}
              />
              <MetricComparison
                label="Taxa de Conversão"
                value={state.conversionRate}
                nationalAvg={nationalAverages.avgConversionRate}
                format="percent"
                icon={<MousePointerClick className="h-4 w-4 text-muted-foreground" />}
              />
              <MetricComparison
                label="Ticket Médio"
                value={state.avgTicket}
                nationalAvg={nationalAverages.avgTicket}
                format="currency"
                icon={<DollarSign className="h-4 w-4 text-muted-foreground" />}
              />
            </CardContent>
          </Card>

          <Separator />

          {/* Additional Info */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Novos Clientes</p>
              <p className="font-medium tabular-nums">{state.newCustomers}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Sessões</p>
              <p className="font-medium tabular-nums">{state.sessions.toLocaleString("pt-BR")}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Investimento Est.</p>
              <p className="font-medium tabular-nums">{formatCurrency(state.estimatedSpend)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Margem Absoluta</p>
              <p className="font-medium tabular-nums">{formatCurrency(state.marginValue)}</p>
            </div>
          </div>

          <Separator />

          {/* Recommendations */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Recomendações de Ação</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {recommendations.map((rec, idx) => (
                <div key={idx} className="flex gap-2 text-sm">
                  {rec.type === "warning" && (
                    <AlertTriangle className="h-4 w-4 text-yellow-400 flex-shrink-0 mt-0.5" />
                  )}
                  {rec.type === "success" && (
                    <CheckCircle className="h-4 w-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                  )}
                  {rec.type === "info" && (
                    <Target className="h-4 w-4 text-blue-400 flex-shrink-0 mt-0.5" />
                  )}
                  <p className="text-muted-foreground">{rec.message}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </SheetContent>
    </Sheet>
  );
}
