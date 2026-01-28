import React, { useMemo } from "react";
import { Eye, Target, MessageCircle, Users } from "lucide-react";
import { SocialMetricCard } from "./SocialMetricCard";
import { SocialInstagramData } from "@/hooks/useSocialInstagram";
import { SocialInstagramDailyData } from "@/hooks/useSocialInstagramDaily";

interface SocialInsightsCardsProps {
  currentData: Partial<SocialInstagramData>;
  previousData?: SocialInstagramData;
  dailyData: SocialInstagramDailyData[];
}

function calculateVariation(current: number, previous?: number): number | null {
  if (!previous || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export function SocialInsightsCards({ 
  currentData, 
  previousData, 
  dailyData 
}: SocialInsightsCardsProps) {
  // Prepare sparkline data from daily records
  const sparklines = useMemo(() => {
    if (dailyData.length === 0) {
      return {
        impressions: [],
        reach: [],
        interactions: [],
        followers: [],
      };
    }

    return {
      impressions: dailyData.map(d => d.impressions || d.reach || 0),
      reach: dailyData.map(d => d.reach || 0),
      interactions: dailyData.map(d => d.total_interactions || 0),
      followers: dailyData.map(d => d.total_followers || 0),
    };
  }, [dailyData]);

  // Current values with defaults
  const impressions = currentData.impressions || 0;
  const reach = currentData.reach || 0;
  const totalInteractions = currentData.total_interactions || 0;
  const totalFollowers = currentData.total_followers || 0;
  const newFollowers = currentData.new_followers || 0;
  const lostFollowers = currentData.lost_followers || 0;

  // Reach breakdown (estimated if not available)
  const reachFollowers = currentData.reach_followers || 0;
  const reachNonFollowers = currentData.reach_non_followers || (reach - reachFollowers);
  
  // Calculate percentages for reach breakdown
  const reachFollowersPct = reach > 0 ? (reachFollowers / reach) * 100 : 0;
  const reachNonFollowersPct = reach > 0 ? (reachNonFollowers / reach) * 100 : 0;

  // Interactions breakdown (estimated if not available)
  const interactionsFollowers = currentData.interactions_followers || 0;
  const interactionsNonFollowers = currentData.interactions_non_followers || 0;
  const hasInteractionsBreakdown = interactionsFollowers > 0 || interactionsNonFollowers > 0;
  
  // Calculate percentages for interactions breakdown
  const interactionsFollowersPct = totalInteractions > 0 && hasInteractionsBreakdown
    ? (interactionsFollowers / totalInteractions) * 100 
    : 45; // Default estimate
  const interactionsNonFollowersPct = totalInteractions > 0 && hasInteractionsBreakdown
    ? (interactionsNonFollowers / totalInteractions) * 100 
    : 55; // Default estimate

  // Calculate variations
  const impressionsVariation = calculateVariation(impressions, previousData?.impressions);
  const reachVariation = calculateVariation(reach, previousData?.reach);
  const interactionsVariation = calculateVariation(totalInteractions, previousData?.total_interactions);
  const newFollowersVariation = calculateVariation(newFollowers, previousData?.new_followers);
  const lostFollowersVariation = calculateVariation(lostFollowers, previousData?.lost_followers);

  // Previous breakdown variations
  const prevReachFollowers = previousData?.reach_followers || 0;
  const prevReachNonFollowers = previousData?.reach_non_followers || 0;
  const reachFollowersVariation = calculateVariation(reachFollowers, prevReachFollowers);
  const reachNonFollowersVariation = calculateVariation(reachNonFollowers, prevReachNonFollowers);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Card 1: Visualizações (Impressões) */}
      <SocialMetricCard
        title="Visualizações"
        value={impressions || reach} // Fallback to reach if impressions not available
        variation={impressionsVariation || reachVariation}
        tooltip="Total de vezes que seu conteúdo foi exibido (impressões). Uma mesma conta pode gerar múltiplas visualizações."
        sparklineData={sparklines.impressions}
        sparklineColor="hsl(var(--chart-1))"
        icon={<Eye className="h-4 w-4 text-chart-1" />}
        subMetrics={reachFollowers > 0 || reachNonFollowers > 0 ? [
          {
            label: "De seguidores",
            value: `${reachFollowersPct.toFixed(1)}%`,
            variation: reachFollowersVariation,
            tooltip: "Porcentagem de visualizações vindas de seguidores",
          },
          {
            label: "De não seguidores",
            value: `${reachNonFollowersPct.toFixed(1)}%`,
            variation: reachNonFollowersVariation,
            tooltip: "Porcentagem de visualizações vindas de não seguidores",
          },
        ] : []}
      />

      {/* Card 2: Alcance */}
      <SocialMetricCard
        title="Alcance"
        value={reach}
        variation={reachVariation}
        tooltip="Número de contas únicas que viram seu conteúdo. Diferente de visualizações, cada conta é contada apenas uma vez."
        sparklineData={sparklines.reach}
        sparklineColor="hsl(var(--chart-2))"
        icon={<Target className="h-4 w-4 text-chart-2" />}
        subMetrics={[
          {
            label: "De seguidores",
            value: reachFollowers > 0 ? reachFollowers : "—",
            variation: reachFollowersVariation,
            tooltip: "Contas alcançadas que já são seguidores",
          },
          {
            label: "De não seguidores",
            value: reachNonFollowers > 0 ? reachNonFollowers : "—",
            variation: reachNonFollowersVariation,
            tooltip: "Contas alcançadas que não são seguidores (descoberta)",
          },
        ]}
      />

      {/* Card 3: Interações */}
      <SocialMetricCard
        title="Interações"
        value={totalInteractions}
        variation={interactionsVariation}
        tooltip="Total de curtidas, comentários, salvamentos e compartilhamentos em seus posts."
        sparklineData={sparklines.interactions}
        sparklineColor="hsl(var(--chart-3))"
        icon={<MessageCircle className="h-4 w-4 text-chart-3" />}
        progressBars={[
          {
            label: "De não seguidores",
            percent: interactionsNonFollowersPct,
            color: "primary",
          },
          {
            label: "De seguidores",
            percent: interactionsFollowersPct,
            color: "secondary",
          },
        ]}
      />

      {/* Card 4: Seguidores */}
      <SocialMetricCard
        title="Novos Seguidores"
        value={newFollowers}
        variation={newFollowersVariation}
        tooltip="Quantidade de novas contas que começaram a seguir você no período."
        sparklineData={sparklines.followers}
        sparklineColor="hsl(var(--chart-4))"
        icon={<Users className="h-4 w-4 text-chart-4" />}
        subMetrics={[
          {
            label: "Deixaram de seguir",
            value: lostFollowers,
            variation: lostFollowersVariation,
            tooltip: "Quantidade de contas que deixaram de seguir (churn)",
          },
          {
            label: "Saldo líquido",
            value: newFollowers - lostFollowers,
            tooltip: "Crescimento real = novos - perdidos",
          },
        ]}
      />
    </div>
  );
}
