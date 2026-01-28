import React from "react";
import { Users, TrendingUp, Heart, MessageCircle, Activity, Target, Percent } from "lucide-react";
import { SocialInstagramData } from "@/hooks/useSocialInstagram";

interface SocialQuickStatsProps {
  data: Partial<SocialInstagramData>;
  previousMonthData?: SocialInstagramData;
}

function formatFullNumber(value: number): string {
  return value.toLocaleString("pt-BR");
}

function getVariation(current: number, previous: number): { value: number; isPositive: boolean } | null {
  if (previous === undefined || previous === null) return null;
  if (previous === 0 && current === 0) return null;
  if (previous === 0) return { value: 100, isPositive: current > 0 };
  const diff = ((current - previous) / previous) * 100;
  return { value: Math.abs(diff), isPositive: diff >= 0 };
}

export function SocialQuickStats({ data, previousMonthData }: SocialQuickStatsProps) {
  const totalFollowers = (data as any).total_followers || 0;
  const reach = data.reach || 0;
  const totalInteractions = (data as any).total_interactions || 0;
  const avgLikesDaily = (data as any).avg_likes_daily || (data as any).avg_likes || 0;
  const avgCommentsDaily = (data as any).avg_comments_daily || (data as any).avg_comments || 0;
  
  // Calculate engagement rates
  const engInteractionsReach = reach > 0 ? (totalInteractions / reach) * 100 : 0;
  const engLikesCommentsReach = reach > 0 ? ((avgLikesDaily + avgCommentsDaily) / reach) * 100 : 0;
  const engInteractionsFollowers = totalFollowers > 0 ? (totalInteractions / totalFollowers) * 100 : 0;
  
  // Previous month values
  const prevTotalFollowers = (previousMonthData as any)?.total_followers || 0;
  const prevReach = previousMonthData?.reach || 0;
  const prevTotalInteractions = (previousMonthData as any)?.total_interactions || 0;
  const prevAvgLikesDaily = (previousMonthData as any)?.avg_likes_daily || (previousMonthData as any)?.avg_likes || 0;
  const prevAvgCommentsDaily = (previousMonthData as any)?.avg_comments_daily || (previousMonthData as any)?.avg_comments || 0;
  
  // Previous engagement rates
  const prevEngInteractionsReach = prevReach > 0 ? (prevTotalInteractions / prevReach) * 100 : 0;
  const prevEngLikesCommentsReach = prevReach > 0 ? ((prevAvgLikesDaily + prevAvgCommentsDaily) / prevReach) * 100 : 0;
  const prevEngInteractionsFollowers = prevTotalFollowers > 0 ? (prevTotalInteractions / prevTotalFollowers) * 100 : 0;

  const stats = [
    {
      label: "Total Seguidores",
      value: formatFullNumber(totalFollowers),
      icon: Users,
      variation: getVariation(totalFollowers, prevTotalFollowers),
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      label: "Eng. Interações/Alcance",
      value: `${engInteractionsReach.toFixed(2)}%`,
      icon: TrendingUp,
      variation: getVariation(engInteractionsReach, prevEngInteractionsReach),
      color: "text-emerald-500",
      bgColor: "bg-emerald-500/10",
      tooltip: "Total de interações ÷ Alcance",
    },
    {
      label: "Eng. Likes+Comments/Alcance",
      value: `${engLikesCommentsReach.toFixed(2)}%`,
      icon: Percent,
      variation: getVariation(engLikesCommentsReach, prevEngLikesCommentsReach),
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
      tooltip: "(Curtidas + Comentários) ÷ Alcance",
    },
    {
      label: "Eng. Interações/Seguidores",
      value: `${engInteractionsFollowers.toFixed(2)}%`,
      icon: Target,
      variation: getVariation(engInteractionsFollowers, prevEngInteractionsFollowers),
      color: "text-violet-500",
      bgColor: "bg-violet-500/10",
      tooltip: "Total de interações ÷ Seguidores",
    },
    {
      label: "Média Curtidas/Dia",
      value: formatFullNumber(Math.round(avgLikesDaily)),
      icon: Heart,
      variation: getVariation(avgLikesDaily, prevAvgLikesDaily),
      color: "text-rose-500",
      bgColor: "bg-rose-500/10",
    },
    {
      label: "Média Comentários/Dia",
      value: formatFullNumber(Math.round(avgCommentsDaily)),
      icon: MessageCircle,
      variation: getVariation(avgCommentsDaily, prevAvgCommentsDaily),
      color: "text-amber-500",
      bgColor: "bg-amber-500/10",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="p-4 rounded-xl bg-card border border-border/50 hover:border-border transition-colors"
        >
          <div className="flex items-center gap-2 mb-2">
            <div className={`p-1.5 rounded-lg ${stat.bgColor}`}>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </div>
            <span className="text-[10px] font-medium text-foreground/60 uppercase tracking-wide line-clamp-2">
              {stat.label}
            </span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <span className="text-xl font-bold tabular-nums text-foreground">
              {stat.value}
            </span>
            {stat.variation !== null ? (
              <span
                className={`text-xs font-medium tabular-nums ${
                  stat.variation.isPositive ? "text-emerald-500" : "text-rose-500"
                }`}
              >
                {stat.variation.isPositive ? "+" : "-"}
                {stat.variation.value.toFixed(1)}%
              </span>
            ) : previousMonthData ? (
              <span className="text-[10px] text-foreground/40">—</span>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
