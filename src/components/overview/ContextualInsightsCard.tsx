import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { 
  Sparkles, 
  RefreshCw, 
  Brain, 
  AlertTriangle, 
  Target,
  ShoppingCart,
  TrendingUp,
  BarChart3,
  LineChart,
  Info,
  Zap,
  Clock
} from "lucide-react";
import { useContextualInsights, InsightContext, InsightSeverity, PlannedMetrics } from "@/hooks/useContextualInsights";
import { MONTHS_PT, SEGMENT_BENCHMARKS, ECOMMERCE_SEGMENTS, type EcommerceSegment } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
interface MtdData {
  revenue: number;
  spend: number;
  sessions: number;
  orders: number;
  roas: number | null;
  cps: number | null;
  convRate: number | null;
  ticket: number | null;
}

interface ContextualInsightsCardProps {
  context: InsightContext;
  year: number;
  month: number;
  currentDay: number;
  daysInMonth: number;
  mtdData: MtdData;
  contextData?: Record<string, unknown>;
  segment?: string;
  accountName?: string;
}

function InsightsSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="space-y-3 p-4 rounded-lg bg-muted/30">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-5 rounded" />
            <Skeleton className="h-4 w-24" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}

interface PlanningTooltipProps {
  plannedData: PlannedMetrics | null;
  mtdData: MtdData;
  currentDay: number;
  daysInMonth: number;
  context: InsightContext;
}

interface BenchmarkTooltipProps {
  mtdData: MtdData;
  context: InsightContext;
  segment: EcommerceSegment;
}

function getBenchmarkStatus(
  value: number | null, 
  benchmark: { low: number; avg: number; high: number; unit: string }, 
  inverted = false
): "success" | "warning" | "danger" {
  if (value === null) return "warning";
  if (inverted) {
    if (value <= benchmark.high) return "success";
    if (value <= benchmark.avg) return "warning";
    return "danger";
  }
  if (value >= benchmark.high) return "success";
  if (value >= benchmark.low) return "warning";
  return "danger";
}
function BenchmarkTooltip({ mtdData, context, segment }: BenchmarkTooltipProps) {
  const benchmarks = SEGMENT_BENCHMARKS[segment] || SEGMENT_BENCHMARKS.fashion;
  
  const statusColors = {
    success: "text-green-400",
    warning: "text-amber-400",
    danger: "text-red-400",
  };

  const statusLabels = {
    success: "Acima da média",
    warning: "Na média",
    danger: "Abaixo da média",
  };

  const convStatus = getBenchmarkStatus(mtdData.convRate, benchmarks.convRate);
  const ticketStatus = getBenchmarkStatus(mtdData.ticket, benchmarks.ticket);
  const roasStatus = getBenchmarkStatus(mtdData.roas, benchmarks.roas);
  const cpsStatus = getBenchmarkStatus(mtdData.cps, benchmarks.cps, true);

  return (
    <div className="text-xs space-y-3 min-w-[300px]">
      <div className="flex items-center gap-2 pb-2 border-b border-border/50">
        <BarChart3 className="h-4 w-4 text-primary" />
        <span className="font-medium">Benchmarks de Mercado (E-commerce BR)</span>
      </div>

      <div className="space-y-3">
        {/* Taxa de Conversão */}
        <div className="space-y-1">
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground">Taxa de Conversão</span>
            <span className={cn("font-medium", statusColors[convStatus])}>
              {mtdData.convRate !== null ? `${mtdData.convRate.toFixed(2)}%` : "—"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
              <div className="h-full flex">
                <div className="h-full bg-red-500/60" style={{ width: "25%" }} />
                <div className="h-full bg-amber-500/60" style={{ width: "37.5%" }} />
                <div className="h-full bg-green-500/60" style={{ width: "37.5%" }} />
              </div>
            </div>
          </div>
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span>&lt;{benchmarks.convRate.low}%</span>
            <span>{benchmarks.convRate.avg}%</span>
            <span>&gt;{benchmarks.convRate.high}%</span>
          </div>
        </div>

        {/* Ticket Médio */}
        <div className="space-y-1">
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground">Ticket Médio</span>
            <span className={cn("font-medium", statusColors[ticketStatus])}>
              {mtdData.ticket !== null ? `R$ ${mtdData.ticket.toFixed(0)}` : "—"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
              <div className="h-full flex">
                <div className="h-full bg-red-500/60" style={{ width: "25%" }} />
                <div className="h-full bg-amber-500/60" style={{ width: "37.5%" }} />
                <div className="h-full bg-green-500/60" style={{ width: "37.5%" }} />
              </div>
            </div>
          </div>
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span>&lt;R${benchmarks.ticket.low}</span>
            <span>R${benchmarks.ticket.avg}</span>
            <span>&gt;R${benchmarks.ticket.high}</span>
          </div>
        </div>

        {/* ROAS */}
        <div className="space-y-1">
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground">ROAS</span>
            <span className={cn("font-medium", statusColors[roasStatus])}>
              {mtdData.roas !== null ? `${mtdData.roas.toFixed(2)}x` : "—"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
              <div className="h-full flex">
                <div className="h-full bg-red-500/60" style={{ width: "25%" }} />
                <div className="h-full bg-amber-500/60" style={{ width: "37.5%" }} />
                <div className="h-full bg-green-500/60" style={{ width: "37.5%" }} />
              </div>
            </div>
          </div>
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span>&lt;{benchmarks.roas.low}x</span>
            <span>{benchmarks.roas.avg}x</span>
            <span>&gt;{benchmarks.roas.high}x</span>
          </div>
        </div>

        {/* CPS */}
        <div className="space-y-1">
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground">CPS (Custo por Sessão)</span>
            <span className={cn("font-medium", statusColors[cpsStatus])}>
              {mtdData.cps !== null ? `R$ ${mtdData.cps.toFixed(2)}` : "—"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
              <div className="h-full flex">
                <div className="h-full bg-green-500/60" style={{ width: "33%" }} />
                <div className="h-full bg-amber-500/60" style={{ width: "34%" }} />
                <div className="h-full bg-red-500/60" style={{ width: "33%" }} />
              </div>
            </div>
          </div>
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span>&lt;R${benchmarks.cps.high}</span>
            <span>R${benchmarks.cps.avg}</span>
            <span>&gt;R${benchmarks.cps.low}</span>
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-border/30 text-[10px] text-muted-foreground">
        Referência: E-commerce Brasil ({benchmarks.label}). Valores podem variar.
      </div>
    </div>
  );
}

function PlanningTooltip({ plannedData, mtdData, currentDay, daysInMonth, context }: PlanningTooltipProps) {
  if (!plannedData) {
    return (
      <div className="text-xs space-y-1">
        <p className="font-medium text-amber-400">⚠️ Sem dados de planejamento</p>
        <p className="text-muted-foreground">Configure metas na aba Planejamento Anual para ver comparações.</p>
      </div>
    );
  }

  const progressPct = (currentDay / daysInMonth) * 100;
  const proRataRevenue = (plannedData.revenue * currentDay) / daysInMonth;
  const proRataOrders = (plannedData.orders * currentDay) / daysInMonth;
  const proRataSpend = (plannedData.spend * currentDay) / daysInMonth;
  
  const revenueGap = mtdData.revenue - proRataRevenue;
  const ordersGap = mtdData.orders - proRataOrders;
  const spendGap = mtdData.spend - proRataSpend;

  const formatCurrency = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const formatNumber = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 0 });

  return (
    <div className="text-xs space-y-3 min-w-[280px]">
      <div className="flex items-center gap-2 pb-2 border-b border-border/50">
        <Target className="h-4 w-4 text-primary" />
        <span className="font-medium">Dados do Planejamento</span>
      </div>
      
      <div className="space-y-2">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Progresso do mês:</span>
          <span className="font-medium">{currentDay}/{daysInMonth} dias ({progressPct.toFixed(0)}%)</span>
        </div>
        
        <div className="pt-2 border-t border-border/30">
          <p className="text-muted-foreground mb-1">Meta Mensal:</p>
          <div className="grid grid-cols-2 gap-1">
            <span>Receita:</span>
            <span className="text-right font-medium">{formatCurrency(plannedData.revenue)}</span>
            <span>Pedidos:</span>
            <span className="text-right font-medium">{formatNumber(plannedData.orders)}</span>
            <span>Investimento:</span>
            <span className="text-right font-medium">{formatCurrency(plannedData.spend)}</span>
          </div>
        </div>

        <div className="pt-2 border-t border-border/30">
          <p className="text-muted-foreground mb-1">Meta Pro-Rata ({currentDay} dias):</p>
          <div className="grid grid-cols-2 gap-1">
            <span>Receita:</span>
            <span className="text-right font-medium">{formatCurrency(proRataRevenue)}</span>
            <span>Pedidos:</span>
            <span className="text-right font-medium">{formatNumber(proRataOrders)}</span>
            <span>Investimento:</span>
            <span className="text-right font-medium">{formatCurrency(proRataSpend)}</span>
          </div>
        </div>

        <div className="pt-2 border-t border-border/30">
          <p className="text-muted-foreground mb-1">Realizado MTD:</p>
          <div className="grid grid-cols-2 gap-1">
            <span>Receita:</span>
            <span className={cn("text-right font-medium", revenueGap >= 0 ? "text-green-400" : "text-red-400")}>
              {formatCurrency(mtdData.revenue)} ({revenueGap >= 0 ? "+" : ""}{formatCurrency(revenueGap)})
            </span>
            <span>Pedidos:</span>
            <span className={cn("text-right font-medium", ordersGap >= 0 ? "text-green-400" : "text-red-400")}>
              {formatNumber(mtdData.orders)} ({ordersGap >= 0 ? "+" : ""}{formatNumber(ordersGap)})
            </span>
            <span>Investimento:</span>
            <span className={cn("text-right font-medium", spendGap <= 0 ? "text-green-400" : "text-amber-400")}>
              {formatCurrency(mtdData.spend)} ({spendGap >= 0 ? "+" : ""}{formatCurrency(spendGap)})
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

const InsightItem = React.forwardRef<HTMLDivElement, { 
  icon: React.ElementType; 
  title: string; 
  insight: InsightSeverity;
  showPlanningTooltip?: boolean;
  planningTooltipContent?: React.ReactNode;
}>(({ icon: Icon, title, insight, showPlanningTooltip, planningTooltipContent }, ref) => {
  const severityColors = {
    low: "text-green-500 bg-green-500/10 border-green-500/20",
    medium: "text-amber-500 bg-amber-500/10 border-amber-500/20",
    high: "text-red-500 bg-red-500/10 border-red-500/20",
  };

  const severityLabels = {
    low: "OK",
    medium: "Atenção",
    high: "Crítico",
  };

  return (
    <div 
      ref={ref}
      className={cn(
        "p-4 rounded-lg border transition-colors",
        severityColors[insight.severity]
      )}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4" />
          <span className="text-sm font-medium">{title}</span>
          {showPlanningTooltip && planningTooltipContent && (
            <TooltipProvider delayDuration={0}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button className="text-muted-foreground hover:text-foreground transition-colors">
                    <Info className="h-3.5 w-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="p-3 max-w-sm">
                  {planningTooltipContent}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
        <span className={cn(
          "text-xs px-2 py-0.5 rounded-full font-medium",
          insight.severity === "low" && "bg-green-500/20 text-green-400",
          insight.severity === "medium" && "bg-amber-500/20 text-amber-400",
          insight.severity === "high" && "bg-red-500/20 text-red-400"
        )}>
          {severityLabels[insight.severity]}
        </span>
      </div>
      <p className="text-sm text-foreground/80 leading-relaxed">
        {insight.message}
      </p>
    </div>
  );
});

InsightItem.displayName = "InsightItem";

const contextConfig: Record<InsightContext, { 
  icon: React.ElementType; 
  label: string; 
  subtitle: string;
}> = {
  sales: {
    icon: ShoppingCart,
    label: "Análise de Vendas",
    subtitle: "Performance de produtos e categorias",
  },
  traffic: {
    icon: TrendingUp,
    label: "Análise de Tráfego",
    subtitle: "Funil de conversão e canais",
  },
  overview: {
    icon: BarChart3,
    label: "Análise Geral",
    subtitle: "Visão consolidada de KPIs",
  },
  "monthly-trends": {
    icon: LineChart,
    label: "Tendências Históricas",
    subtitle: "Comparação com últimos 12 meses",
  },
};

export function ContextualInsightsCard({
  context,
  year,
  month,
  currentDay,
  daysInMonth,
  mtdData,
  contextData,
  segment,
  accountName,
}: ContextualInsightsCardProps) {
  const { 
    insights, 
    plannedData, 
    isLoading, 
    isFetching,
    isError, 
    refetch,
    generate,
    hasGenerated,
    dataUpdatedAt,
  } = useContextualInsights({
    context,
    year,
    month,
    currentDay,
    daysInMonth,
    mtdData,
    contextData,
    segment,
    accountName,
  });

  const config = contextConfig[context];
  const hasData = mtdData.revenue > 0 || mtdData.spend > 0 || mtdData.sessions > 0 || mtdData.orders > 0;

  // Resolve segment with fallback
  const resolvedSegment: EcommerceSegment = (segment && segment in SEGMENT_BENCHMARKS) 
    ? (segment as EcommerceSegment) 
    : "fashion";

  const planningTooltipContent = (
    <PlanningTooltip 
      plannedData={plannedData} 
      mtdData={mtdData} 
      currentDay={currentDay} 
      daysInMonth={daysInMonth}
      context={context}
    />
  );

  const benchmarkTooltipContent = (
    <BenchmarkTooltip mtdData={mtdData} context={context} segment={resolvedSegment} />
  );

  // Format timestamp
  const timestampLabel = dataUpdatedAt 
    ? formatDistanceToNow(new Date(dataUpdatedAt), { addSuffix: true, locale: ptBR })
    : null;

  if (!hasData) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <CardTitle className="text-base">Insight da I.A</CardTitle>
            </div>
            <span className="text-xs text-muted-foreground">{config.subtitle}</span>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-6">
            Sem dados suficientes para análise. Adicione dados para gerar insights.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">Insight da I.A</CardTitle>
            <span className="text-xs text-muted-foreground">
              {config.label} - {MONTHS_PT[month - 1]} {year}
            </span>
            {timestampLabel && hasGenerated && (
              <span className="text-xs text-muted-foreground/70 flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {timestampLabel}
              </span>
            )}
          </div>
          {hasGenerated ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              disabled={isLoading || isFetching}
              className="h-8 gap-1.5"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
              <span className="text-xs">Atualizar</span>
            </Button>
          ) : (
            <Button
              variant="default"
              size="sm"
              onClick={generate}
              disabled={isLoading || isFetching}
              className="h-8 gap-1.5"
            >
              <Zap className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
              <span className="text-xs">Gerar Análise</span>
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {isLoading || isFetching ? (
          <InsightsSkeleton />
        ) : insights && hasGenerated ? (
          <div className="grid gap-4 md:grid-cols-3">
            <InsightItem
              icon={Brain}
              title="Diagnóstico"
              insight={insights.diagnosis}
              showPlanningTooltip
              planningTooltipContent={benchmarkTooltipContent}
            />
            <InsightItem
              icon={AlertTriangle}
              title="Risco"
              insight={insights.risk}
              showPlanningTooltip
              planningTooltipContent={planningTooltipContent}
            />
            <InsightItem
              icon={Target}
              title="Ação Prioritária"
              insight={insights.priority}
            />
          </div>
        ) : (
          <div className="text-center py-8 space-y-3">
            <div className="flex justify-center">
              <div className="p-3 rounded-full bg-primary/10">
                <Sparkles className="h-6 w-6 text-primary" />
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Análise de IA disponível</p>
              <p className="text-xs text-muted-foreground mt-1">
                Clique em "Gerar Análise" para receber diagnóstico, riscos e ações prioritárias.
              </p>
            </div>
          </div>
        )}
        {isError && (
          <p className="text-xs text-muted-foreground text-center mt-2">
            Erro ao carregar insights. Clique em Atualizar para tentar novamente.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
