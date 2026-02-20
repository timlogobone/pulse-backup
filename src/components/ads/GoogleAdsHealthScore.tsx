import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { GoogleAdsKpis, GoogleAdsDailyPoint } from "@/hooks/useGoogleAdsAnalysis";

interface Props {
  current: GoogleAdsKpis;
  comparison: GoogleAdsKpis | null;
  dailySeries: GoogleAdsDailyPoint[];
}

function computeScore(current: GoogleAdsKpis, comparison: GoogleAdsKpis | null, dailySeries: GoogleAdsDailyPoint[]): { score: number; trend: "up" | "down" | "stable"; summary: string } {
  let score = 50;

  // 1. CPA trend (40%) — lower is better. Benchmark: if CPA < ticket médio (~100), good
  if (comparison && comparison.cpa > 0) {
    const cpaChange = ((current.cpa - comparison.cpa) / comparison.cpa) * 100;
    if (cpaChange < -20) score += 20;
    else if (cpaChange < -5) score += 10;
    else if (cpaChange > 20) score -= 20;
    else if (cpaChange > 5) score -= 10;
  } else if (current.conversions > 0) {
    score += 5; // Having conversions is positive
  }

  // 2. Volume conversions (30%)
  if (current.conversions >= 20) score += 15;
  else if (current.conversions >= 5) score += 5;
  else if (current.conversions === 0 && current.spend > 50) score -= 15;

  // 3. CTR (15%) — benchmark: 2% for search
  if (current.ctr >= 3) score += 10;
  else if (current.ctr >= 1.5) score += 5;
  else if (current.ctr < 0.5 && current.impressions > 100) score -= 8;

  // 4. Spend efficiency (15%) — days with spend but 0 conversions
  if (dailySeries.length > 0) {
    const wasteDays = dailySeries.filter(d => d.spend > 0 && d.conversions === 0).length;
    const wasteRatio = wasteDays / dailySeries.length;
    if (wasteRatio <= 0.1) score += 8;
    else if (wasteRatio <= 0.3) score += 2;
    else if (wasteRatio >= 0.6) score -= 12;
    else score -= 5;
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  let trend: "up" | "down" | "stable" = "stable";
  if (comparison && comparison.cpa > 0) {
    const cpaDelta = ((current.cpa - comparison.cpa) / comparison.cpa) * 100;
    if (cpaDelta < -5) trend = "up"; // CPA dropping = improving
    else if (cpaDelta > 5) trend = "down";
  }

  const issues: string[] = [];
  if (current.ctr < 1 && current.impressions > 100) issues.push("CTR baixo");
  if (dailySeries.length >= 3) {
    const wasteDays = dailySeries.filter(d => d.spend > 0 && d.conversions === 0).length;
    if (wasteDays >= 3) issues.push(`${wasteDays} dias sem conversão`);
  }
  if (comparison && comparison.cpa > 0 && current.cpa > comparison.cpa * 1.2) issues.push("CPA subindo");

  let summary: string;
  if (score >= 70) summary = issues.length ? `Conta saudável, mas ${issues.join(" e ")}.` : "Google Ads performando bem.";
  else if (score >= 40) summary = `Performance moderada${issues.length ? `: ${issues.join(", ")}` : ""}. Revisão recomendada.`;
  else summary = `Conta em risco${issues.length ? `: ${issues.join(", ")}` : ""}. Intervenção urgente.`;

  return { score, trend, summary };
}

function getScoreColor(score: number) {
  if (score >= 70) return { ring: "text-green-500", bg: "bg-green-500/10", border: "border-green-500/30" };
  if (score >= 40) return { ring: "text-yellow-500", bg: "bg-yellow-500/10", border: "border-yellow-500/30" };
  return { ring: "text-red-500", bg: "bg-red-500/10", border: "border-red-500/30" };
}

export function GoogleAdsHealthScore({ current, comparison, dailySeries }: Props) {
  const { score, trend, summary } = computeScore(current, comparison, dailySeries);
  const colors = getScoreColor(score);
  const TrendIcon = trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;
  const trendLabel = trend === "up" ? "Melhorando" : trend === "down" ? "Piorando" : "Estável";
  const trendColor = trend === "up" ? "text-green-500" : trend === "down" ? "text-red-500" : "text-muted-foreground";
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <Card className={`${colors.bg} ${colors.border} border`}>
      <CardContent className="flex items-center gap-6 py-5 px-6">
        <div className="relative flex-shrink-0">
          <svg width="96" height="96" viewBox="0 0 96 96">
            <circle cx="48" cy="48" r={radius} fill="none" stroke="hsl(var(--border))" strokeWidth="6" />
            <circle cx="48" cy="48" r={radius} fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} className={colors.ring} transform="rotate(-90 48 48)" style={{ transition: "stroke-dashoffset 0.8s ease" }} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-2xl font-bold ${colors.ring}`}>{score}</span>
            <span className="text-[9px] text-muted-foreground uppercase tracking-wider">Score</span>
          </div>
        </div>
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">Health Score — Google Ads</h3>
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
