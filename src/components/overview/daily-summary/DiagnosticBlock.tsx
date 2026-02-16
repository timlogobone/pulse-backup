import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Search, ArrowUp, ArrowDown } from "lucide-react";
import type { RevenueDriver } from "@/hooks/useDailySummary";

const fmtC = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);

interface Props {
  drivers: RevenueDriver[];
  diagnosticText: string;
}

export function DiagnosticBlock({ drivers, diagnosticText }: Props) {
  if (drivers.length === 0) return null;

  const maxAbs = Math.max(...drivers.map(d => Math.abs(d.impact)), 1);

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Search className="h-4 w-4 text-chart-2" />
          Por que variou?
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0 space-y-4">
        {/* Diagnostic text */}
        <p className="text-sm text-foreground/80 leading-relaxed bg-muted/40 rounded-lg p-3 border border-border/30">
          {diagnosticText}
        </p>

        {/* Waterfall bars */}
        <div className="space-y-3">
          {drivers.map((d) => {
            const isPositive = d.impact >= 0;
            const widthPct = Math.min((Math.abs(d.impact) / maxAbs) * 100, 100);
            return (
              <div key={d.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">{d.label}</span>
                  <span className={cn("font-semibold tabular-nums", isPositive ? "text-emerald-500" : "text-red-500")}>
                    {isPositive ? "+" : ""}{fmtC(d.impact)}
                  </span>
                </div>
                <div className="h-6 w-full bg-muted/30 rounded-md overflow-hidden relative flex items-center">
                  <div className="absolute left-1/2 top-0 h-full w-px bg-border/60 z-10" />
                  {isPositive ? (
                    <div
                      className="absolute left-1/2 h-full bg-emerald-500/25 border-r-2 border-emerald-500 rounded-r-md transition-all"
                      style={{ width: `${widthPct / 2}%` }}
                    />
                  ) : (
                    <div
                      className="absolute h-full bg-red-500/25 border-l-2 border-red-500 rounded-l-md transition-all"
                      style={{ width: `${widthPct / 2}%`, right: "50%" }}
                    />
                  )}
                  <span className={cn(
                    "absolute text-[10px] font-medium tabular-nums z-20",
                    isPositive ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
                    isPositive ? "left-[52%]" : "right-[52%]"
                  )}>
                    {Math.abs(d.pct).toFixed(0)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
