import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { RetentionBenchmark } from "@/hooks/useChurnPrediction";
import { Info, Target, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface RetentionBenchmarkCardProps {
  benchmarks: RetentionBenchmark[];
  isLoading?: boolean;
}

const formatValue = (value: number, metric: string) => {
  if (metric.includes("Ticket")) {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  }
  return `${value.toFixed(1)}%`;
};

export function RetentionBenchmarkCard({ benchmarks, isLoading }: RetentionBenchmarkCardProps) {
  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Benchmark de Retenção</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-24 bg-muted rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (benchmarks.length === 0) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            <Target className="h-4 w-4 text-primary" />
            Benchmark de Retenção
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-foreground/50 text-center py-8">
            Dados insuficientes para gerar benchmarks.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <TooltipProvider>
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-primary" />
            <CardTitle className="text-base font-medium">Benchmark de Retenção</CardTitle>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-4 w-4 text-foreground/40 cursor-help" />
              </TooltipTrigger>
              <TooltipContent side="right" className="max-w-sm text-sm">
                <p className="font-medium mb-1">Comparativo histórico:</p>
                <p>Compare seu cohort atual com os melhores e piores meses. O "Gap" mostra quanto você precisa melhorar para igualar seu melhor resultado.</p>
              </TooltipContent>
            </Tooltip>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {benchmarks.map((benchmark) => {
            const progressPct = benchmark.bestValue > 0 
              ? (benchmark.currentValue / benchmark.bestValue) * 100 
              : 0;
            
            const isPositive = benchmark.gap <= 0;
            
            return (
              <div key={benchmark.metric} className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-medium">{benchmark.metric}</h4>
                  <span className={cn(
                    "text-xs px-2 py-0.5 rounded-full",
                    isPositive 
                      ? "bg-emerald-500/20 text-emerald-500" 
                      : "bg-amber-500/20 text-amber-500"
                  )}>
                    {isPositive ? "No topo!" : `Gap: ${formatValue(benchmark.gap, benchmark.metric)}`}
                  </span>
                </div>
                
                <div className="flex items-center gap-4">
                  {/* Worst */}
                  <div className="text-center min-w-[80px]">
                    <p className="text-xs text-foreground/50 mb-1">{benchmark.worstMonth}</p>
                    <p className="text-sm font-medium text-red-500 tabular-nums">
                      {formatValue(benchmark.worstValue, benchmark.metric)}
                    </p>
                  </div>
                  
                  {/* Progress bar */}
                  <div className="flex-1 relative h-8">
                    <div className="absolute inset-0 bg-muted rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-red-500 via-amber-500 to-emerald-500 opacity-30"
                        style={{ width: "100%" }}
                      />
                      <div 
                        className="absolute top-0 left-0 h-full bg-primary rounded-full transition-all"
                        style={{ width: `${Math.min(progressPct, 100)}%` }}
                      />
                      {/* Current marker */}
                      <div 
                        className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-primary rounded-full border-2 border-background shadow-lg"
                        style={{ left: `calc(${Math.min(progressPct, 100)}% - 8px)` }}
                      />
                    </div>
                  </div>
                  
                  {/* Best */}
                  <div className="text-center min-w-[80px]">
                    <p className="text-xs text-foreground/50 mb-1">{benchmark.bestMonth}</p>
                    <p className="text-sm font-medium text-emerald-500 tabular-nums">
                      {formatValue(benchmark.bestValue, benchmark.metric)}
                    </p>
                  </div>
                </div>
                
                {/* Current value label */}
                <div className="flex justify-center">
                  <div className="inline-flex items-center gap-2 text-sm bg-muted/50 px-3 py-1 rounded-full">
                    <span className="text-foreground/60">Atual:</span>
                    <span className="font-semibold tabular-nums">{formatValue(benchmark.currentValue, benchmark.metric)}</span>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Insight */}
          <div className="mt-4 p-3 bg-muted/30 rounded-lg border border-border/50">
            <p className="text-sm text-foreground/70">
              <span className="font-medium text-foreground">💡 Ação:</span>{" "}
              Investigue o que foi diferente nos meses de melhor performance. Campanhas específicas? 
              Sazonalidade? Produto novo? Replique as condições de sucesso.
            </p>
          </div>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
