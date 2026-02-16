import React from "react";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { MtdSummary, DaySummary } from "@/hooks/useDailySummary";

const fmtC = (v: number, d = 0) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: d, maximumFractionDigits: d }).format(v);

interface Props {
  mtd: MtdSummary;
  daysElapsed: number;
  daysInMonth: number;
  yesterday: DaySummary;
  yesterdayCompare: DaySummary;
}

type HealthLevel = "great" | "good" | "warning" | "danger";

function getHealthScore(mtd: MtdSummary, daysElapsed: number, daysInMonth: number): {
  level: HealthLevel;
  score: number;
  label: string;
  emoji: string;
  description: string;
} {
  const pctElapsed = daysElapsed / daysInMonth;
  const hasTarget = mtd.targetRevenue > 0;

  if (!hasTarget) {
    // Fallback: compare projected vs last month would need extra data
    // For now show neutral
    return { level: "good", score: 50, label: "Sem meta", emoji: "📊", description: "Configure metas para ver a saúde do mês." };
  }

  const pctAchieved = mtd.pctRevenue;
  const expectedPct = pctElapsed * 100;
  
  // How ahead/behind we are relative to expected pacing
  const pacingRatio = expectedPct > 0 ? pctAchieved / expectedPct : 1;

  let level: HealthLevel;
  let emoji: string;
  let label: string;
  let description: string;

  if (pacingRatio >= 1.1) {
    level = "great";
    emoji = "🚀";
    label = "Excelente";
    description = `Acima do ritmo! ${pctAchieved.toFixed(0)}% da meta com ${expectedPct.toFixed(0)}% do mês.`;
  } else if (pacingRatio >= 0.9) {
    level = "good";
    emoji = "✅";
    label = "No ritmo";
    description = `Mês saudável. ${pctAchieved.toFixed(0)}% da meta com ${expectedPct.toFixed(0)}% do mês.`;
  } else if (pacingRatio >= 0.7) {
    level = "warning";
    emoji = "⚠️";
    label = "Atenção";
    description = `Levemente abaixo. ${pctAchieved.toFixed(0)}% da meta com ${expectedPct.toFixed(0)}% do mês.`;
  } else {
    level = "danger";
    emoji = "🔴";
    label = "Crítico";
    description = `Meta em risco. Apenas ${pctAchieved.toFixed(0)}% com ${expectedPct.toFixed(0)}% do mês.`;
  }

  const score = Math.min(Math.round(pacingRatio * 100), 150);

  return { level, score, label, emoji, description };
}

const levelColors: Record<HealthLevel, { bg: string; ring: string; text: string }> = {
  great: { bg: "bg-emerald-500/10", ring: "stroke-emerald-500", text: "text-emerald-500" },
  good: { bg: "bg-emerald-500/10", ring: "stroke-emerald-500", text: "text-emerald-500" },
  warning: { bg: "bg-amber-500/10", ring: "stroke-amber-500", text: "text-amber-500" },
  danger: { bg: "bg-red-500/10", ring: "stroke-red-500", text: "text-red-500" },
};

function HealthRing({ score, level }: { score: number; level: HealthLevel }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(score, 100);
  const offset = circumference - (pct / 100) * circumference;
  const colors = levelColors[level];

  return (
    <div className="relative w-32 h-32">
      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="hsl(var(--muted))" strokeWidth="8" opacity={0.3} />
        <circle
          cx="60" cy="60" r={radius} fill="none"
          className={colors.ring}
          strokeWidth="8" strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.8s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold tabular-nums">{pct}%</span>
      </div>
    </div>
  );
}

export function HealthHero({ mtd, daysElapsed, daysInMonth, yesterday, yesterdayCompare }: Props) {
  const health = getHealthScore(mtd, daysElapsed, daysInMonth);
  const colors = levelColors[health.level];

  // Yesterday summary
  const yRevChange = yesterdayCompare.revenue > 0
    ? ((yesterday.revenue - yesterdayCompare.revenue) / yesterdayCompare.revenue) * 100
    : 0;
  const yRevPositive = yRevChange >= 0;

  const fmtN = (v: number) => new Intl.NumberFormat("pt-BR").format(Math.round(v));

  return (
    <div className={cn("rounded-xl border p-6 space-y-5", colors.bg, "border-border/40")}>
      {/* Hero: Score + Verdict */}
      <div className="flex items-center gap-6">
        <HealthRing score={health.score} level={health.level} />
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{health.emoji}</span>
            <h2 className={cn("text-xl font-bold", colors.text)}>{health.label}</h2>
          </div>
          <p className="text-sm text-muted-foreground">{health.description}</p>
          {mtd.targetRevenue > 0 && (
            <p className="text-xs text-muted-foreground mt-1">
              Meta: {fmtC(mtd.targetRevenue)} · Dia {daysElapsed}/{daysInMonth}
            </p>
          )}
        </div>
      </div>

      {/* Yesterday line */}
      <div className="flex items-center gap-2 rounded-lg bg-background/60 border border-border/30 px-4 py-3">
        <span className="text-xs text-muted-foreground font-medium shrink-0">Ontem:</span>
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-semibold tabular-nums">{fmtC(yesterday.revenue)}</span>
            <span className={cn("text-xs font-medium tabular-nums inline-flex items-center gap-0.5", yRevPositive ? "text-emerald-500" : "text-red-500")}>
              {yRevPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {Math.abs(yRevChange).toFixed(0)}%
            </span>
          </div>
          <span className="text-border">·</span>
          <span className="text-xs text-muted-foreground">{fmtN(yesterday.orders)} pedidos</span>
          <span className="text-border">·</span>
          <span className="text-xs text-muted-foreground">{fmtN(yesterday.sessions)} sessões</span>
          <span className="text-border">·</span>
          <span className="text-xs text-muted-foreground">ROAS {yesterday.roas ? `${yesterday.roas.toFixed(2)}x` : "—"}</span>
        </div>
      </div>
    </div>
  );
}
