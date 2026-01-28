import React from "react";
import { Users, TrendingUp, Heart, MessageCircle } from "lucide-react";
import { SocialInstagramData } from "@/hooks/useSocialInstagram";

interface SocialQuickStatsProps {
  data: Partial<SocialInstagramData>;
  previousMonthData?: SocialInstagramData;
}

function formatNumber(value: number): string {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return value.toLocaleString("pt-BR");
}

function getVariation(current: number, previous: number): { value: number; isPositive: boolean } | null {
  if (!previous || previous === 0) return null;
  const diff = ((current - previous) / previous) * 100;
  return { value: Math.abs(diff), isPositive: diff >= 0 };
}

export function SocialQuickStats({ data, previousMonthData }: SocialQuickStatsProps) {
  const totalFollowers = (data as any).total_followers || 0;
  const avgLikes = (data as any).avg_likes || 0;
  const avgComments = (data as any).avg_comments || 0;
  const reach = data.reach || 0;
  const totalInteractions = (data as any).total_interactions || 0;
  
  // Calculate engagement rate: (likes + comments) / reach * 100
  const engagementRate = reach > 0 ? ((avgLikes + avgComments) / reach) * 100 : 0;
  
  // Previous month values
  const prevTotalFollowers = (previousMonthData as any)?.total_followers || 0;
  const prevAvgLikes = (previousMonthData as any)?.avg_likes || 0;
  const prevAvgComments = (previousMonthData as any)?.avg_comments || 0;
  const prevEngagementRate = previousMonthData?.reach 
    ? ((prevAvgLikes + prevAvgComments) / previousMonthData.reach) * 100 
    : 0;

  const stats = [
    {
      label: "Total Seguidores",
      value: formatNumber(totalFollowers),
      icon: Users,
      variation: getVariation(totalFollowers, prevTotalFollowers),
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      label: "Taxa de Engajamento",
      value: `${engagementRate.toFixed(2)}%`,
      icon: TrendingUp,
      variation: getVariation(engagementRate, prevEngagementRate),
      color: "text-emerald-500",
      bgColor: "bg-emerald-500/10",
    },
    {
      label: "Média Curtidas",
      value: formatNumber(avgLikes),
      icon: Heart,
      variation: getVariation(avgLikes, prevAvgLikes),
      color: "text-rose-500",
      bgColor: "bg-rose-500/10",
    },
    {
      label: "Média Comentários",
      value: formatNumber(avgComments),
      icon: MessageCircle,
      variation: getVariation(avgComments, prevAvgComments),
      color: "text-amber-500",
      bgColor: "bg-amber-500/10",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="p-4 rounded-xl bg-card border border-border/50 hover:border-border transition-colors"
        >
          <div className="flex items-center gap-2 mb-2">
            <div className={`p-1.5 rounded-lg ${stat.bgColor}`}>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </div>
            <span className="text-xs font-medium text-foreground/60 uppercase tracking-wide">
              {stat.label}
            </span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <span className="text-2xl font-bold tabular-nums text-foreground">
              {stat.value}
            </span>
            {stat.variation && (
              <span
                className={`text-xs font-medium tabular-nums ${
                  stat.variation.isPositive ? "text-emerald-500" : "text-rose-500"
                }`}
              >
                {stat.variation.isPositive ? "+" : "-"}
                {stat.variation.value.toFixed(1)}%
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
