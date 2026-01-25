import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Minus, Target, Calendar, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface TargetProjectionProps {
  target: {
    revenue: number;
    spend: number;
    roasPlan: number;
  };
  mtd: {
    revenue: number;
  };
  projection: {
    byRhythm: number;
    gapToTarget: number;
    avgPerDayNeeded: number;
    daysRemaining: number;
    daysElapsed: number;
    status: "ahead" | "on_track" | "behind";
  };
}

export function TargetProjection({ target, mtd, projection }: TargetProjectionProps) {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const progressPercent = target.revenue > 0 
    ? Math.min((mtd.revenue / target.revenue) * 100, 100) 
    : 0;

  const statusConfig = {
    ahead: {
      label: "Acima da meta",
      color: "bg-emerald-500/20 text-emerald-500 border-emerald-500/30",
      icon: TrendingUp,
    },
    on_track: {
      label: "No ritmo",
      color: "bg-amber-500/20 text-amber-500 border-amber-500/30",
      icon: Minus,
    },
    behind: {
      label: "Abaixo da meta",
      color: "bg-rose-500/20 text-rose-500 border-rose-500/30",
      icon: TrendingDown,
    },
  };

  const config = statusConfig[projection.status];
  const StatusIcon = config.icon;

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Target className="h-5 w-5" />
            Meta & Projeção
          </CardTitle>
          <Badge variant="outline" className={cn("gap-1", config.color)}>
            <StatusIcon className="h-3 w-3" />
            {config.label}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        {/* Progress Bar */}
        <div className="mb-6">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-muted-foreground">Progresso</span>
            <span className="tabular-nums font-medium">{progressPercent.toFixed(1)}%</span>
          </div>
          <div className="h-3 bg-muted rounded-full overflow-hidden">
            <div
              className={cn(
                "h-full transition-all duration-500",
                projection.status === "ahead" && "bg-emerald-500",
                projection.status === "on_track" && "bg-amber-500",
                projection.status === "behind" && "bg-rose-500"
              )}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Meta do Mês</p>
            <p className="text-xl font-bold tabular-nums">{formatCurrency(target.revenue)}</p>
          </div>

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Projeção por Ritmo</p>
            <p className={cn(
              "text-xl font-bold tabular-nums",
              projection.byRhythm >= target.revenue ? "text-emerald-500" : "text-rose-500"
            )}>
              {formatCurrency(projection.byRhythm)}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Falta para Meta</p>
            <p className="text-xl font-bold tabular-nums">
              {formatCurrency(Math.max(projection.gapToTarget, 0))}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Média/Dia Necessária</p>
            <p className="text-xl font-bold tabular-nums">
              {formatCurrency(projection.avgPerDayNeeded)}
            </p>
          </div>
        </div>

        {/* Days Progress */}
        <div className="mt-6 pt-4 border-t border-border/50">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">
                {projection.daysElapsed} dias passados
              </span>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">
              {projection.daysRemaining} dias restantes
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
