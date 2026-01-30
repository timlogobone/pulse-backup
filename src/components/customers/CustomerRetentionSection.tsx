import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { RetentionMetrics } from "@/hooks/useCustomerIntelligence";
import { ArrowRight, TrendingDown, Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface CustomerRetentionSectionProps {
  metrics: RetentionMetrics;
  isLoading?: boolean;
}

export function CustomerRetentionSection({ metrics, isLoading }: CustomerRetentionSectionProps) {
  const stages = [
    {
      label: "1ª → 2ª Compra",
      avgDays: metrics.avgTimeTo2nd,
      color: "bg-emerald-500",
      tooltip: "Tempo médio entre primeira e segunda compra. É a janela mais crítica: se o cliente não volta nesse período, dificilmente voltará. Ideal: <45 dias.",
    },
    {
      label: "2ª → 3ª Compra",
      avgDays: metrics.avgTimeTo3rd,
      color: "bg-blue-500",
      tooltip: "Tempo médio entre segunda e terceira compra. Geralmente menor que o anterior, indicando hábito formado. Se maior, cliente pode estar perdendo interesse.",
    },
    {
      label: "3ª → 4ª Compra",
      avgDays: metrics.avgTimeTo4th,
      color: "bg-violet-500",
      tooltip: "Tempo médio entre terceira e quarta compra. Clientes neste estágio têm alto LTV potencial. Invista em programas de fidelidade e benefícios exclusivos.",
    },
  ];

  const distribution = [
    {
      label: "Até 30 dias",
      count: metrics.secondOrderIn30Days,
      pct: metrics.secondOrderIn30DaysPct,
      color: "bg-emerald-500",
      tooltip: "Clientes que fizeram 2ª compra em até 30 dias. São os mais engajados. Meta saudável: >15%. Indica forte conexão com a marca.",
    },
    {
      label: "Até 60 dias",
      count: metrics.secondOrderIn60Days,
      pct: metrics.secondOrderIn60DaysPct,
      color: "bg-blue-500",
      tooltip: "Clientes que fizeram 2ª compra entre 31-60 dias. Janela ainda recuperável com campanhas de recompra. Meta: >30% cumulativo.",
    },
    {
      label: "Até 90 dias",
      count: metrics.secondOrderIn90Days,
      pct: metrics.secondOrderIn90DaysPct,
      color: "bg-violet-500",
      tooltip: "Clientes que fizeram 2ª compra entre 61-90 dias. Limite para considerar 'ativo'. Após 90 dias, reativação fica mais difícil e cara.",
    },
  ];

  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Retenção e Recompra</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-24 bg-muted rounded" />
            <div className="h-32 bg-muted rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  // Find where the biggest drop happens
  const dropAnalysis = (() => {
    if (metrics.secondOrderIn30DaysPct < 10) {
      return { stage: "1ª → 2ª compra", severity: "critical" };
    } else if (metrics.secondOrderIn30DaysPct < 20) {
      return { stage: "1ª → 2ª compra", severity: "warning" };
    }
    return null;
  })();

  return (
    <TooltipProvider>
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <TrendingDown className="h-4 w-4 text-primary" />
            <CardTitle className="text-base font-medium">Retenção e Recompra</CardTitle>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-4 w-4 text-foreground/40 cursor-help" />
              </TooltipTrigger>
              <TooltipContent side="right" className="max-w-sm text-sm">
                <p className="font-medium mb-1">Como analisar:</p>
                <p>Esta seção mostra a dinâmica de recompra da sua base. Identifique onde os clientes "morrem" (param de comprar) e em quanto tempo eles voltam. Tempo menor = base mais saudável.</p>
              </TooltipContent>
            </Tooltip>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Time Between Orders */}
          <div>
            <h4 className="text-sm font-medium text-foreground/70 mb-3">Tempo Médio Entre Compras</h4>
            <div className="flex items-center gap-2">
              {stages.map((stage, i) => (
                <React.Fragment key={stage.label}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex-1 cursor-help">
                        <div className={cn("h-2 rounded-full", stage.color, stage.avgDays === null && "opacity-30")} />
                        <div className="mt-2 text-center">
                          <p className="text-xs text-foreground/60">{stage.label}</p>
                          <p className="text-lg font-semibold text-foreground tabular-nums">
                            {stage.avgDays !== null ? `${Math.round(stage.avgDays)}d` : "—"}
                          </p>
                        </div>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="max-w-xs text-sm">
                      <p>{stage.tooltip}</p>
                    </TooltipContent>
                  </Tooltip>
                  {i < stages.length - 1 && (
                    <ArrowRight className="h-4 w-4 text-foreground/30 flex-shrink-0" />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Distribution */}
          <div>
            <h4 className="text-sm font-medium text-foreground/70 mb-3">
              Distribuição: Tempo até 2ª Compra
            </h4>
            <div className="space-y-3">
              {distribution.map((item) => (
                <Tooltip key={item.label}>
                  <TooltipTrigger asChild>
                    <div className="flex items-center gap-3 cursor-help">
                      <span className="text-xs text-foreground/60 w-20">{item.label}</span>
                      <div className="flex-1 h-6 bg-muted rounded-full overflow-hidden">
                        <div
                          className={cn("h-full rounded-full transition-all", item.color)}
                          style={{ width: `${Math.min(item.pct, 100)}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium text-foreground w-16 text-right tabular-nums">
                        {item.pct.toFixed(1)}%
                      </span>
                      <span className="text-xs text-foreground/50 w-16 text-right tabular-nums">
                        ({item.count.toLocaleString("pt-BR")})
                      </span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="left" className="max-w-xs text-sm">
                    <p>{item.tooltip}</p>
                  </TooltipContent>
                </Tooltip>
              ))}
            </div>
          </div>

          {/* Drop Indicator */}
          {dropAnalysis && (
            <div className={cn(
              "p-3 rounded-lg border",
              dropAnalysis.severity === "critical" 
                ? "bg-red-500/10 border-red-500/30" 
                : "bg-amber-500/10 border-amber-500/30"
            )}>
              <p className="text-sm">
                <span className={cn(
                  "font-medium",
                  dropAnalysis.severity === "critical" ? "text-red-500" : "text-amber-500"
                )}>
                  ⚠️ Gargalo identificado:
                </span>{" "}
                <span className="text-foreground/80">
                  A base está "morrendo" na transição da{" "}
                  <strong>{dropAnalysis.stage}</strong>. 
                  {metrics.secondOrderIn30DaysPct < 10 
                    ? " Menos de 10% retornam em 30 dias."
                    : " Poucos clientes convertem rápido."}
                </span>
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
