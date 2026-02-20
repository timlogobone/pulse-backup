import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { MetaAdsKpis, MetaAdCreative, MetaAdsDailyPoint } from "@/hooks/useMetaAdsAnalysis";

interface Props {
  current: MetaAdsKpis;
  comparison: MetaAdsKpis | null;
  creatives: MetaAdCreative[];
  dailySeries: MetaAdsDailyPoint[];
}

function getAiStatus(c: MetaAdCreative) {
  if (c.roas >= 3 && c.ctrLink >= 1) return "Escalar";
  if (c.roas >= 1.5) return "Manter";
  if (c.frequency > 3) return "Ajustar";
  if (c.roas >= 0.5 && c.spend > 0) return "Ajustar";
  return "Pausar";
}

function computeScore(current: MetaAdsKpis, comparison: MetaAdsKpis | null, creatives: MetaAdCreative[], dailySeries: MetaAdsDailyPoint[]): { score: number; trend: "up" | "down" | "stable"; summary: string } {
  let score = 50; // base

  // 1. ROAS component (30 pts) — benchmark: 2.0
  const roasScore = Math.min(current.roas / 2.0, 1.5) * 20;
  score += roasScore - 10;

  // 2. CPM trend 7d (20 pts)
  if (dailySeries.length >= 7) {
    const last7 = dailySeries.slice(-7);
    const first3Avg = last7.slice(0, 3).reduce((s, d) => s + d.cpm, 0) / 3;
    const last3Avg = last7.slice(-3).reduce((s, d) => s + d.cpm, 0) / 3;
    if (first3Avg > 0) {
      const cpmChange = ((last3Avg - first3Avg) / first3Avg) * 100;
      if (cpmChange > 20) score -= 15;
      else if (cpmChange > 10) score -= 8;
      else if (cpmChange < -10) score += 8;
      else score += 3;
    }
  }

  // 3. Frequency (15 pts) — ideal < 2.5
  if (current.frequency <= 2) score += 10;
  else if (current.frequency <= 3) score += 3;
  else if (current.frequency <= 4) score -= 5;
  else score -= 12;

  // 4. CTR Link (15 pts) — benchmark: 1.0%
  if (current.ctrLink >= 1.5) score += 10;
  else if (current.ctrLink >= 1.0) score += 5;
  else if (current.ctrLink >= 0.5) score -= 3;
  else score -= 10;

  // 5. % creatives to pause (20 pts)
  if (creatives.length > 0) {
    const pauseCount = creatives.filter(c => getAiStatus(c) === "Pausar").length;
    const pausePct = pauseCount / creatives.length;
    if (pausePct <= 0.1) score += 10;
    else if (pausePct <= 0.3) score += 3;
    else if (pausePct <= 0.5) score -= 5;
    else score -= 12;
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  // Trend
  let trend: "up" | "down" | "stable" = "stable";
  if (comparison) {
    const roasDelta = comparison.roas > 0 ? ((current.roas - comparison.roas) / comparison.roas) * 100 : 0;
    if (roasDelta > 5) trend = "up";
    else if (roasDelta < -5) trend = "down";
  }

  // Summary
  const issues: string[] = [];
  if (current.frequency > 3) issues.push("frequência alta");
  if (dailySeries.length >= 4) {
    const recentCpm = dailySeries.slice(-3).reduce((s, d) => s + d.cpm, 0) / 3;
    const olderCpm = dailySeries.slice(-7, -4).reduce((s, d) => s + d.cpm, 0) / Math.max(dailySeries.slice(-7, -4).length, 1);
    if (olderCpm > 0 && ((recentCpm - olderCpm) / olderCpm) > 0.15) issues.push("CPM subindo");
  }
  if (current.ctrLink < 0.5) issues.push("CTR Link muito baixo");

  let summary: string;
  if (score >= 70) summary = issues.length ? `Conta saudável, mas ${issues.join(" e ")} — atenção.` : "Conta saudável — performance dentro do esperado.";
  else if (score >= 40) summary = `Performance moderada${issues.length ? `: ${issues.join(", ")}` : ""}. Ação recomendada.`;
  else summary = `Conta em risco${issues.length ? `: ${issues.join(", ")}` : ""}. Intervenção urgente.`;

  return { score, trend, summary };
}

function getScoreColor(score: number) {
  if (score >= 70) return { ring: "text-green-500", bg: "bg-green-500/10", border: "border-green-500/30" };
  if (score >= 40) return { ring: "text-yellow-500", bg: "bg-yellow-500/10", border: "border-yellow-500/30" };
  return { ring: "text-red-500", bg: "bg-red-500/10", border: "border-red-500/30" };
}

export function AdsHealthScore({ current, comparison, creatives, dailySeries }: Props) {
  const { score, trend, summary } = computeScore(current, comparison, creatives, dailySeries);
  const colors = getScoreColor(score);

  const TrendIcon = trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;
  const trendLabel = trend === "up" ? "Melhorando" : trend === "down" ? "Piorando" : "Estável";
  const trendColor = trend === "up" ? "text-green-500" : trend === "down" ? "text-red-500" : "text-muted-foreground";

  // SVG gauge
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <Card className={`${colors.bg} ${colors.border} border`}>
      <CardContent className="flex items-center gap-6 py-5 px-6">
        {/* Circular gauge */}
        <div className="relative flex-shrink-0">
          <svg width="96" height="96" viewBox="0 0 96 96">
            <circle cx="48" cy="48" r={radius} fill="none" stroke="hsl(var(--border))" strokeWidth="6" />
            <circle
              cx="48" cy="48" r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className={colors.ring}
              transform="rotate(-90 48 48)"
              style={{ transition: "stroke-dashoffset 0.8s ease" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-2xl font-bold ${colors.ring}`}>{score}</span>
            <span className="text-[9px] text-muted-foreground uppercase tracking-wider">Score</span>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">Health Score</h3>
            <div className={`flex items-center gap-1 text-xs ${trendColor}`}>
              <TrendIcon className="h-3.5 w-3.5" />
              <span>{trendLabel}</span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">{summary}</p>
        </div>
      </CardContent>
    </Card>
  );
}
