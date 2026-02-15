import React, { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, Zap, Target, AlertTriangle, BarChart3, Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TrafficAnalysisData } from "@/hooks/useTrafficAnalysis";

interface Props {
  data: TrafficAnalysisData | null;
  isLoading: boolean;
}

interface Insight {
  icon: React.ElementType;
  label: string;
  value: string;
  detail?: string;
  color: string;
}

export function TrafficExecutiveSummary({ data, isLoading }: Props) {
  const insights = useMemo<Insight[]>(() => {
    if (!data) return [];
    const result: Insight[] = [];

    // 1. Fastest growing channel (by delta)
    const channels = [
      { name: "Meta", metric: data.metrics.sessionsFacebook },
      { name: "Google", metric: data.metrics.sessionsGoogle },
      { name: "Orgânico", metric: data.metrics.sessionsOrganic },
      { name: "TikTok", metric: data.metrics.sessionsTiktok },
      { name: "Direto", metric: data.metrics.sessionsDirect },
    ].filter(c => c.metric.value > 0);

    const fastestGrowing = [...channels].sort((a, b) => b.metric.delta - a.metric.delta)[0];
    if (fastestGrowing && fastestGrowing.metric.delta > 0) {
      result.push({
        icon: TrendingUp,
        label: "Canal em crescimento",
        value: fastestGrowing.name,
        detail: `+${fastestGrowing.metric.delta.toFixed(1)}%`,
        color: "text-chart-3",
      });
    }

    // 2. Largest channel by volume
    const largestChannel = data.channelDistribution[0];
    if (largestChannel) {
      const totalSessions = data.metrics.sessions.value;
      const pct = totalSessions > 0 ? (largestChannel.value / totalSessions) * 100 : 0;
      result.push({
        icon: BarChart3,
        label: "Canal dominante",
        value: largestChannel.name,
        detail: `${pct.toFixed(1)}% das sessões`,
        color: "text-chart-1",
      });
    }

    // 3. Funnel bottleneck (lowest conversion step)
    const funnel = data.funnel;
    const topValue = funnel.users > 0 ? funnel.users : funnel.sessions;
    const steps = [
      { name: "View Item", rate: topValue > 0 ? (funnel.viewItem / topValue) * 100 : 0, from: "Usuários" },
      { name: "Add to Cart", rate: funnel.viewItem > 0 ? (funnel.addToCart / funnel.viewItem) * 100 : 0, from: "View Item" },
      { name: "Checkout", rate: funnel.addToCart > 0 ? (funnel.checkout / funnel.addToCart) * 100 : 0, from: "Cart" },
      { name: "Compra", rate: funnel.checkout > 0 ? (funnel.purchase / funnel.checkout) * 100 : 0, from: "Checkout" },
    ].filter(s => s.rate > 0);

    if (steps.length > 0) {
      const bottleneck = [...steps].sort((a, b) => a.rate - b.rate)[0];
      result.push({
        icon: AlertTriangle,
        label: "Gargalo do funil",
        value: `${bottleneck.from} → ${bottleneck.name}`,
        detail: `${bottleneck.rate.toFixed(1)}%`,
        color: "text-chart-5",
      });
    }

    // 4. Global conversion rate
    const globalConv = topValue > 0 ? (funnel.purchase / topValue) * 100 : 0;
    if (globalConv > 0) {
      result.push({
        icon: Target,
        label: "Conversão total",
        value: `${globalConv.toFixed(2)}%`,
        detail: `${new Intl.NumberFormat("pt-BR").format(funnel.purchase)} compras`,
        color: "text-primary",
      });
    }

    // 5. Best converting state
    const bestState = data.stateConversion.filter(s => s.sessions && s.sessions > 50)
      .sort((a, b) => b.conversionRate - a.conversionRate)[0];
    if (bestState && bestState.conversionRate > 0) {
      result.push({
        icon: Globe,
        label: "Melhor UF (conv.)",
        value: bestState.state,
        detail: `${bestState.conversionRate.toFixed(2)}% de conv.`,
        color: "text-chart-2",
      });
    }

    // 6. Paid media dependency (paid sessions / total sessions)
    const paidSessions = data.metrics.sessionsPaidMedia.value;
    const totalSessionsAll = data.metrics.sessions.value;
    if (totalSessionsAll > 0 && paidSessions > 0) {
      const paidPct = (paidSessions / totalSessionsAll) * 100;
      result.push({
        icon: Zap,
        label: "Dependência Mídia",
        value: `${paidPct.toFixed(1)}%`,
        detail: `${new Intl.NumberFormat("pt-BR").format(paidSessions)} sessões pagas`,
        color: "text-chart-4",
      });
    }

    return result;
  }, [data]);

  if (isLoading) return (
    <Card className="bg-card/50"><CardContent className="p-4"><Skeleton className="h-16 w-full" /></CardContent></Card>
  );

  if (insights.length === 0) return null;

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">Resumo Executivo</CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {insights.map((ins, i) => (
            <div key={i} className="flex items-start gap-2 p-2 rounded-lg bg-muted/30">
              <ins.icon className={cn("h-4 w-4 mt-0.5 shrink-0", ins.color)} />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{ins.label}</p>
                <p className="text-sm font-medium truncate">{ins.value}</p>
                {ins.detail && <p className="text-xs text-muted-foreground tabular-nums">{ins.detail}</p>}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
