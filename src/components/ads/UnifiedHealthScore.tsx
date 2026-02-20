import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface Props {
  metaScore: number;
  googleScore: number;
  metaSpend: number;
  googleSpend: number;
}

function getScoreColor(score: number) {
  if (score >= 70) return { ring: "text-green-500", bg: "bg-green-500/10", border: "border-green-500/30" };
  if (score >= 40) return { ring: "text-yellow-500", bg: "bg-yellow-500/10", border: "border-yellow-500/30" };
  return { ring: "text-red-500", bg: "bg-red-500/10", border: "border-red-500/30" };
}

function ScoreMini({ label, score }: { label: string; score: number }) {
  const c = getScoreColor(score);
  return (
    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-md ${c.bg} border ${c.border}`}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={`text-sm font-bold ${c.ring}`}>{score}</span>
    </div>
  );
}

export function UnifiedHealthScore({ metaScore, googleScore, metaSpend, googleSpend }: Props) {
  const totalSpend = metaSpend + googleSpend;
  const weightedScore = totalSpend > 0
    ? Math.round((metaScore * metaSpend + googleScore * googleSpend) / totalSpend)
    : Math.round((metaScore + googleScore) / 2);

  const colors = getScoreColor(weightedScore);
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (weightedScore / 100) * circumference;

  const summary = weightedScore >= 70
    ? "Performance geral saudável nos dois canais."
    : weightedScore >= 40
    ? "Performance moderada — atenção nos canais com score baixo."
    : "Performance crítica — intervenção necessária em um ou mais canais.";

  return (
    <Card className={`${colors.bg} ${colors.border} border`}>
      <CardContent className="flex items-center gap-6 py-5 px-6">
        <div className="relative flex-shrink-0">
          <svg width="96" height="96" viewBox="0 0 96 96">
            <circle cx="48" cy="48" r={radius} fill="none" stroke="hsl(var(--border))" strokeWidth="6" />
            <circle cx="48" cy="48" r={radius} fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} className={colors.ring} transform="rotate(-90 48 48)" style={{ transition: "stroke-dashoffset 0.8s ease" }} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-2xl font-bold ${colors.ring}`}>{weightedScore}</span>
            <span className="text-[9px] text-muted-foreground uppercase tracking-wider">Score</span>
          </div>
        </div>
        <div className="flex-1 min-w-0 space-y-2">
          <h3 className="text-sm font-semibold">Health Score Unificado</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">{summary}</p>
          <div className="flex items-center gap-3">
            <ScoreMini label="Meta" score={metaScore} />
            <ScoreMini label="Google" score={googleScore} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
