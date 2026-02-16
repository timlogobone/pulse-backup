import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Package, TrendingDown, TrendingUp } from "lucide-react";
import type { ProductDay, ProductAnomaly } from "@/hooks/useDailySummary";

const fmtC = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);

interface Props {
  topProducts: ProductDay[];
  productAnomalies: ProductAnomaly[];
}

export function ProductsBlock({ topProducts, productAnomalies }: Props) {
  if (topProducts.length === 0) {
    return (
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Package className="h-4 w-4 text-chart-1" />
            Produtos do Dia
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          <p className="text-xs text-muted-foreground italic">Dados de produtos não disponíveis para hoje.</p>
        </CardContent>
      </Card>
    );
  }

  const maxRev = Math.max(...topProducts.map(p => p.revenue), 1);

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Package className="h-4 w-4 text-chart-1" />
          Produtos do Dia
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0 space-y-4">
        {/* Top 5 horizontal bars */}
        <div className="space-y-2">
          {topProducts.map((p, i) => (
            <div key={p.itemName} className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground w-5 text-right shrink-0 tabular-nums">{i + 1}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-0.5">
                  <span className="text-xs font-medium truncate max-w-[60%]">{p.itemName}</span>
                  <div className="flex items-center gap-2 text-xs tabular-nums shrink-0">
                    <span className="font-semibold">{fmtC(p.revenue)}</span>
                    <span className="text-muted-foreground">{p.orders} ped.</span>
                    <span className="text-muted-foreground w-10 text-right">{p.sharePct.toFixed(0)}%</span>
                  </div>
                </div>
                <div className="h-1.5 bg-muted/30 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-chart-1/50 rounded-full transition-all"
                    style={{ width: `${(p.revenue / maxRev) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Anomalies */}
        {productAnomalies.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-border/30">
            <p className="text-xs font-medium text-muted-foreground">Anomalias vs Média 7d</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {productAnomalies.slice(0, 6).map((a) => {
                const isDown = a.direction === "down";
                return (
                  <div key={a.itemName} className={cn(
                    "flex items-center gap-2 p-2 rounded-md border text-xs",
                    isDown ? "border-red-500/20 bg-red-500/5" : "border-emerald-500/20 bg-emerald-500/5"
                  )}>
                    {isDown ? <TrendingDown className="h-3.5 w-3.5 text-red-500 shrink-0" /> : <TrendingUp className="h-3.5 w-3.5 text-emerald-500 shrink-0" />}
                    <span className="truncate flex-1">{a.itemName}</span>
                    <span className={cn("font-semibold tabular-nums shrink-0", isDown ? "text-red-500" : "text-emerald-500")}>
                      {a.changePct > 0 ? "+" : ""}{a.changePct.toFixed(0)}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
