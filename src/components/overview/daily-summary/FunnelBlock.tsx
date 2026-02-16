import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Filter } from "lucide-react";
import type { DaySummary } from "@/hooks/useDailySummary";

const fmtN = (v: number) => new Intl.NumberFormat("pt-BR").format(Math.round(v));
const fmtPct = (v: number) => `${v.toFixed(1)}%`;

interface FunnelStep {
  label: string;
  value: number;
  color: string;
}

interface Props {
  today: DaySummary;
  avg7d: DaySummary;
}

export function FunnelBlock({ today, avg7d }: Props) {
  const steps: FunnelStep[] = [
    { label: "Sessões", value: today.sessions, color: "bg-chart-1" },
    { label: "Viu Produto", value: today.viewItem, color: "bg-chart-2" },
    { label: "Add Carrinho", value: today.addToCart, color: "bg-chart-3" },
    { label: "Checkout", value: today.initiateCheckout, color: "bg-chart-4" },
    { label: "Compra", value: today.purchase, color: "bg-chart-5" },
  ];

  const maxVal = Math.max(...steps.map(s => s.value), 1);
  const hasData = steps.some(s => s.value > 0);

  // Rates between steps
  const rates: { label: string; rate: number | null; avg7Rate: number | null }[] = [];
  for (let i = 0; i < steps.length - 1; i++) {
    const from = steps[i].value;
    const to = steps[i + 1].value;
    const rate = from > 0 ? (to / from) * 100 : null;

    // Avg 7d rates
    const avg7Steps = [avg7d.sessions, avg7d.viewItem, avg7d.addToCart, avg7d.initiateCheckout, avg7d.purchase];
    const avgFrom = avg7Steps[i];
    const avgTo = avg7Steps[i + 1];
    const avg7Rate = avgFrom > 0 ? (avgTo / avgFrom) * 100 : null;

    rates.push({ label: `${steps[i].label} → ${steps[i + 1].label}`, rate, avg7Rate });
  }

  if (!hasData) {
    return (
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Filter className="h-4 w-4 text-chart-3" />
            Funil do Site
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          <p className="text-xs text-muted-foreground italic">Dados de funil não disponíveis para hoje.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Filter className="h-4 w-4 text-chart-3" />
          Funil do Site
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0 space-y-4">
        {/* Horizontal funnel */}
        <div className="space-y-2">
          {steps.map((step, i) => {
            const widthPct = (step.value / maxVal) * 100;
            return (
              <div key={step.label} className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground w-24 text-right shrink-0">{step.label}</span>
                <div className="flex-1 h-7 bg-muted/20 rounded-md overflow-hidden relative">
                  <div
                    className={cn("h-full rounded-md transition-all", step.color, "opacity-60")}
                    style={{ width: `${Math.max(widthPct, 2)}%` }}
                  />
                  <span className="absolute inset-y-0 left-2 flex items-center text-xs font-medium tabular-nums">
                    {fmtN(step.value)}
                  </span>
                </div>
                {i < steps.length - 1 && rates[i]?.rate !== null && (
                  <span className="text-[10px] text-muted-foreground tabular-nums w-12 text-right shrink-0">
                    {fmtPct(rates[i].rate!)}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Rate comparison */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {rates.map((r) => {
            if (r.rate === null) return null;
            const diff = r.avg7Rate && r.avg7Rate > 0 ? r.rate - r.avg7Rate : null;
            const isDown = diff !== null && diff < -3;
            return (
              <div key={r.label} className={cn(
                "p-2 rounded-md text-center border",
                isDown ? "border-red-500/30 bg-red-500/5" : "border-border/30 bg-muted/20"
              )}>
                <p className="text-[10px] text-muted-foreground truncate">{r.label}</p>
                <p className={cn("text-sm font-semibold tabular-nums", isDown && "text-red-500")}>
                  {fmtPct(r.rate)}
                </p>
                {diff !== null && (
                  <p className={cn("text-[10px] tabular-nums", diff > 0 ? "text-emerald-500" : diff < -3 ? "text-red-500" : "text-muted-foreground")}>
                    {diff > 0 ? "+" : ""}{diff.toFixed(1)}pp vs 7d
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
