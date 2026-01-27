import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Sparkles, 
  RefreshCw, 
  Brain, 
  AlertTriangle, 
  Target,
  ShoppingCart,
  TrendingUp,
  BarChart3,
  LineChart
} from "lucide-react";
import { useContextualInsights, InsightContext, InsightSeverity } from "@/hooks/useContextualInsights";
import { MONTHS_PT } from "@/lib/constants";
import { cn } from "@/lib/utils";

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

const InsightItem = React.forwardRef<HTMLDivElement, { 
  icon: React.ElementType; 
  title: string; 
  insight: InsightSeverity;
}>(({ icon: Icon, title, insight }, ref) => {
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
}: ContextualInsightsCardProps) {
  const { data: insights, isLoading, refetch, isError } = useContextualInsights({
    context,
    year,
    month,
    currentDay,
    daysInMonth,
    mtdData,
    contextData,
  });

  const config = contextConfig[context];
  const hasData = mtdData.revenue > 0 || mtdData.spend > 0 || mtdData.sessions > 0 || mtdData.orders > 0;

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
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading}
            className="h-8 gap-1.5"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isLoading && "animate-spin")} />
            <span className="text-xs">Atualizar</span>
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <InsightsSkeleton />
        ) : insights ? (
          <div className="grid gap-4 md:grid-cols-3">
            <InsightItem
              icon={Brain}
              title="Diagnóstico"
              insight={insights.diagnosis}
            />
            <InsightItem
              icon={AlertTriangle}
              title="Risco"
              insight={insights.risk}
            />
            <InsightItem
              icon={Target}
              title="Ação Prioritária"
              insight={insights.priority}
            />
          </div>
        ) : null}
        {isError && (
          <p className="text-xs text-muted-foreground text-center mt-2">
            Erro ao carregar insights. Clique em Atualizar para tentar novamente.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
