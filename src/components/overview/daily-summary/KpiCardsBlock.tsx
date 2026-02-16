import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DollarSign, ShoppingCart, Eye, Target, TrendingUp,
  Zap, BarChart3, ArrowUpRight, ArrowDownRight, Minus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { DaySummary, SparklinePoint } from "@/hooks/useDailySummary";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";

// ── Formatters ──
const fmtC = (v: number, d = 2) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const fmtN = (v: number) => new Intl.NumberFormat("pt-BR").format(Math.round(v));
const fmtPct = (v: number) => `${v.toFixed(1)}%`;

// ── Sparkline SVG ──
function Sparkline({ data, color = "currentColor", className }: { data: SparklinePoint[]; color?: string; className?: string }) {
  if (data.length < 2) return null;
  const vals = data.map(d => d.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;
  const w = 60, h = 20;
  const points = vals.map((v, i) => `${(i / (vals.length - 1)) * w},${h - ((v - min) / range) * h}`).join(" ");
  return (
    <svg width={w} height={h} className={cn("opacity-50", className)} viewBox={`0 0 ${w} ${h}`}>
      <polyline fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" points={points} />
    </svg>
  );
}

// ── Contextual color logic ──
function getContextualColor(metric: string, current: number, previous: number, today: DaySummary, compare: DaySummary): "positive" | "negative" | "neutral" | "warning" {
  if (previous === 0) return "neutral";
  const pct = ((current - previous) / previous) * 100;

  switch (metric) {
    case "revenue":
    case "orders":
    case "sessions":
    case "convRate":
      return pct > 2 ? "positive" : pct < -2 ? "negative" : "neutral";
    case "ticket":
      return pct > 2 ? "positive" : pct < -10 ? "negative" : pct < -2 ? "warning" : "neutral";
    case "spend": {
      // Spend up is only good if revenue kept up
      const revChange = compare.revenue > 0 ? (today.revenue - compare.revenue) / compare.revenue : 0;
      const spendChange = pct / 100;
      if (spendChange > 0.05 && revChange < spendChange * 0.5) return "negative";
      if (spendChange < -0.05) return "positive";
      return "neutral";
    }
    case "roas":
      return pct > 2 ? "positive" : pct < -5 ? "negative" : "neutral";
    default:
      return "neutral";
  }
}

const colorMap = {
  positive: "text-emerald-500",
  negative: "text-red-500",
  warning: "text-amber-500",
  neutral: "text-muted-foreground",
};

// ── Badge ──
function ContextualBadge({ metric, current, previous, today, compare }: {
  metric: string; current: number; previous: number; today: DaySummary; compare: DaySummary;
}) {
  if (previous === 0) return <span className="text-xs text-muted-foreground">—</span>;
  const pct = ((current - previous) / previous) * 100;
  const color = getContextualColor(metric, current, previous, today, compare);
  const Icon = pct > 0 ? ArrowUpRight : pct < 0 ? ArrowDownRight : Minus;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium tabular-nums", colorMap[color])}>
      <Icon className="h-3 w-3" />
      {Math.abs(pct).toFixed(0)}%
    </span>
  );
}

// ── KPI Card ──
function KpiCard({ label, value, metric, icon: Icon, current, previous, spark, today, compare, className }: {
  label: string; value: string; metric: string; icon: React.ElementType;
  current: number; previous: number; spark: SparklinePoint[];
  today: DaySummary; compare: DaySummary; className?: string;
}) {
  const color = getContextualColor(metric, current, previous, today, compare);
  return (
    <div className={cn("flex flex-col gap-2 p-3 rounded-lg bg-muted/30 border border-border/30", className)}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={cn("p-1.5 rounded-md", color === "negative" ? "bg-red-500/10" : color === "warning" ? "bg-amber-500/10" : "bg-primary/10")}>
            <Icon className={cn("h-3.5 w-3.5", color === "negative" ? "text-red-500" : color === "warning" ? "text-amber-500" : "text-primary")} />
          </div>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
        <Sparkline data={spark} color={color === "negative" ? "#ef4444" : color === "warning" ? "#f59e0b" : "#10b981"} />
      </div>
      <div className="flex items-end justify-between">
        <p className="text-lg font-semibold tabular-nums truncate">{value}</p>
        <ContextualBadge metric={metric} current={current} previous={previous} today={today} compare={compare} />
      </div>
    </div>
  );
}

// ── Main Block ──
interface Props {
  today: DaySummary;
  compare: DaySummary;
  compareLabel: string;
  sparklines: Record<string, SparklinePoint[]>;
}

export function KpiCardsBlock({ today, compare, compareLabel, sparklines }: Props) {
  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Zap className="h-4 w-4 text-chart-4" />
            Hoje em 30 Segundos
          </CardTitle>
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider">{compareLabel}</span>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard label="Receita" value={fmtC(today.revenue)} metric="revenue" icon={DollarSign}
            current={today.revenue} previous={compare.revenue} spark={sparklines.revenue} today={today} compare={compare} />
          <KpiCard label="Pedidos" value={fmtN(today.orders)} metric="orders" icon={ShoppingCart}
            current={today.orders} previous={compare.orders} spark={sparklines.orders} today={today} compare={compare} />
          <KpiCard label="Sessões" value={fmtN(today.sessions)} metric="sessions" icon={Eye}
            current={today.sessions} previous={compare.sessions} spark={sparklines.sessions} today={today} compare={compare} />
          <KpiCard label="Conversão" value={today.convRate ? fmtPct(today.convRate) : "—"} metric="convRate" icon={Target}
            current={today.convRate || 0} previous={compare.convRate || 0} spark={sparklines.convRate} today={today} compare={compare} />
          <KpiCard label="Ticket Médio" value={today.ticket ? fmtC(today.ticket) : "—"} metric="ticket" icon={BarChart3}
            current={today.ticket || 0} previous={compare.ticket || 0} spark={sparklines.ticket} today={today} compare={compare} />
          {/* Investimento + ROAS side by side */}
          <KpiCard label="Investimento" value={fmtC(today.spend)} metric="spend" icon={TrendingUp}
            current={today.spend} previous={compare.spend} spark={sparklines.spend} today={today} compare={compare} />
          <KpiCard label="ROAS" value={today.roas ? `${today.roas.toFixed(2)}x` : "—"} metric="roas" icon={Target}
            current={today.roas || 0} previous={compare.roas || 0} spark={sparklines.roas} today={today} compare={compare}
            className="md:col-span-1" />
        </div>
      </CardContent>
    </Card>
  );
}
