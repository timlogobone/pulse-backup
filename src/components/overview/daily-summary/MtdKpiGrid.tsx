import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { DollarSign, ShoppingCart, TrendingUp, Target } from "lucide-react";
import type { MtdSummary } from "@/hooks/useDailySummary";

const fmtC = (v: number, d = 0) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const fmtN = (v: number) => new Intl.NumberFormat("pt-BR").format(Math.round(v));

interface Props {
  mtd: MtdSummary;
  daysElapsed: number;
  daysInMonth: number;
}

export function MtdKpiGrid({ mtd, daysElapsed, daysInMonth }: Props) {
  const expectedPct = (daysElapsed / daysInMonth) * 100;

  const cards = [
    {
      label: "Receita",
      icon: DollarSign,
      value: fmtC(mtd.revenue),
      target: mtd.targetRevenue > 0 ? fmtC(mtd.targetRevenue) : null,
      pct: mtd.pctRevenue,
    },
    {
      label: "Pedidos",
      icon: ShoppingCart,
      value: fmtN(mtd.orders),
      target: mtd.targetOrders > 0 ? fmtN(mtd.targetOrders) : null,
      pct: mtd.targetOrders > 0 ? (mtd.orders / mtd.targetOrders) * 100 : 0,
    },
    {
      label: "Investimento",
      icon: TrendingUp,
      value: fmtC(mtd.spend),
      target: mtd.targetSpend > 0 ? fmtC(mtd.targetSpend) : null,
      pct: mtd.pctSpend,
    },
    {
      label: "ROAS",
      icon: Target,
      value: mtd.roas ? `${mtd.roas.toFixed(2)}x` : "—",
      target: null,
      pct: 0,
      isRoas: true,
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {cards.map((c) => {
        const pacingOk = c.pct >= expectedPct * 0.85;
        const isRoas = (c as any).isRoas;
        
        return (
          <Card key={c.label} className="bg-card/50 border-border/50">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center gap-2">
                <c.icon className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">{c.label}</span>
              </div>
              <p className="text-xl font-bold tabular-nums">{c.value}</p>
              {c.target && !isRoas && (
                <>
                  <Progress value={Math.min(c.pct, 100)} className="h-1.5" />
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-muted-foreground tabular-nums">
                      {c.pct.toFixed(0)}% de {c.target}
                    </span>
                    <span className={cn(
                      "text-[10px] font-medium",
                      pacingOk ? "text-emerald-500" : "text-red-500"
                    )}>
                      {pacingOk ? "✓" : "⚠"}
                    </span>
                  </div>
                </>
              )}
              {isRoas && (
                <span className={cn(
                  "text-[10px] font-medium",
                  mtd.roas && mtd.roas >= 2 ? "text-emerald-500" : mtd.roas && mtd.roas >= 1 ? "text-amber-500" : "text-red-500"
                )}>
                  {mtd.roas && mtd.roas >= 2 ? "✓ Saudável" : mtd.roas && mtd.roas >= 1 ? "⚠ Atenção" : "🔴 Crítico"}
                </span>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
