import React, { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ShieldCheck, AlertTriangle, CheckCircle2, XCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import type { TrafficAnalysisData } from "@/hooks/useTrafficAnalysis";

interface Props {
  data: TrafficAnalysisData | null;
  isLoading: boolean;
  lastSyncAt?: string | null;
}

interface QualityMetric {
  label: string;
  value: string;
  status: "good" | "warning" | "bad";
  tooltip?: string;
}

interface Alert {
  message: string;
  severity: "warning" | "error";
}

export function TrafficDataQualityCard({ data, isLoading, lastSyncAt }: Props) {
  const { metrics: qualityMetrics, alerts, overallScore } = useMemo(() => {
    if (!data) return { metrics: [], alerts: [], overallScore: 0 };

    const m = data.metrics;
    const funnel = data.funnel;
    const result: QualityMetric[] = [];
    const alertList: Alert[] = [];

    // 1. UTM Coverage: sessions with identified channel vs total
    const totalSessions = m.sessions.value;
    const knownChannelSessions =
      m.sessionsFacebook.value +
      m.sessionsGoogle.value +
      m.sessionsOrganic.value +
      m.sessionsDirect.value +
      m.sessionsTiktok.value +
      m.sessionsWhatsapp.value +
      m.sessionsEmail.value +
      m.sessionsSocial.value;
    const utmCoverage = totalSessions > 0 ? (knownChannelSessions / totalSessions) * 100 : 0;
    const utmStatus: "good" | "warning" | "bad" =
      utmCoverage >= 90 ? "good" : utmCoverage >= 70 ? "warning" : "bad";
    result.push({
      label: "Cobertura UTM",
      value: `${utmCoverage.toFixed(0)}%`,
      status: utmStatus,
    });
    if (utmCoverage < 70) {
      alertList.push({ message: `${(100 - utmCoverage).toFixed(0)}% das sessões sem canal identificado`, severity: "warning" });
    }

    // 2. Funnel events completeness
    const hasViewItem = funnel.viewItem > 0;
    const hasAddToCart = funnel.addToCart > 0;
    const hasCheckout = funnel.checkout > 0;
    const hasPurchase = funnel.purchase > 0;
    const funnelSteps = [hasViewItem, hasAddToCart, hasCheckout, hasPurchase];
    const funnelComplete = funnelSteps.filter(Boolean).length;
    const funnelPct = (funnelComplete / 4) * 100;
    const funnelStatus: "good" | "warning" | "bad" =
      funnelComplete === 4 ? "good" : funnelComplete >= 3 ? "warning" : "bad";
    result.push({
      label: "Eventos de Funil",
      value: `${funnelComplete}/4 etapas`,
      status: funnelStatus,
    });

    if (!hasViewItem) alertList.push({ message: "Evento view_item não coletado", severity: "error" });
    if (!hasAddToCart) alertList.push({ message: "Evento add_to_cart não coletado", severity: "error" });
    if (!hasCheckout) alertList.push({ message: "Evento begin_checkout não coletado", severity: "warning" });

    // 3. Funnel coherence: checkout > purchase should hold
    if (hasCheckout && hasPurchase && funnel.purchase > funnel.checkout) {
      alertList.push({ message: "Compras > Checkouts — possível erro de tracking", severity: "error" });
    }
    if (hasAddToCart && hasCheckout && funnel.checkout > funnel.addToCart) {
      alertList.push({ message: "Checkouts > Add to Cart — possível erro de tracking", severity: "warning" });
    }

    // 4. Bounce rate anomaly
    const bounceRate = m.bounceRate.value;
    if (bounceRate > 80) {
      alertList.push({ message: `Bounce rate muito alto (${bounceRate.toFixed(0)}%)`, severity: "warning" });
    }

    // 5. Sessions sanity — check if sessions data exists
    const sessionsCoverage = totalSessions > 0 ? "good" : "bad";
    result.push({
      label: "Sessões GA4",
      value: totalSessions > 0 ? new Intl.NumberFormat("pt-BR").format(totalSessions) : "Sem dados",
      status: sessionsCoverage as "good" | "bad",
    });

    // Overall score (simple average)
    const statusScores = { good: 100, warning: 60, bad: 20 };
    const overall = result.length > 0
      ? result.reduce((s, r) => s + statusScores[r.status], 0) / result.length
      : 0;

    return { metrics: result, alerts: alertList, overallScore: Math.round(overall) };
  }, [data]);

  if (isLoading) {
    return (
      <Card className="bg-card/50 border-border/50">
        <CardContent className="p-4">
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!data) return null;

  const scoreColor =
    overallScore >= 80 ? "text-green-400" : overallScore >= 50 ? "text-amber-400" : "text-red-400";
  const scoreBg =
    overallScore >= 80 ? "bg-green-500/10 border-green-500/20" : overallScore >= 50 ? "bg-amber-500/10 border-amber-500/20" : "bg-red-500/10 border-red-500/20";
  const statusIcon =
    overallScore >= 80 ? CheckCircle2 : overallScore >= 50 ? AlertTriangle : XCircle;
  const StatusIcon = statusIcon;

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <CardTitle className="text-base font-medium">Qualidade do Tracking</CardTitle>
          </div>
          <div className={cn("flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium", scoreBg, scoreColor)}>
            <StatusIcon className="h-3.5 w-3.5" />
            {overallScore}%
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
          {qualityMetrics.map((qm, i) => {
            const statusColors = {
              good: "text-green-400",
              warning: "text-amber-400",
              bad: "text-red-400",
            };
            return (
              <div key={i} className="flex items-center gap-2 p-2 rounded-lg bg-muted/30">
                <div className={cn("h-2 w-2 rounded-full shrink-0", {
                  "bg-green-400": qm.status === "good",
                  "bg-amber-400": qm.status === "warning",
                  "bg-red-400": qm.status === "bad",
                })} />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{qm.label}</p>
                  <p className={cn("text-sm font-medium tabular-nums", statusColors[qm.status])}>
                    {qm.value}
                  </p>
                </div>
              </div>
            );
          })}
          {/* Last sync */}
          <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/30">
            <Clock className="h-3 w-3 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Último sync GA4</p>
              <p className="text-sm font-medium text-muted-foreground truncate">
                {lastSyncAt
                  ? new Date(lastSyncAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
                  : "—"}
              </p>
            </div>
          </div>
        </div>

        {/* Alerts */}
        {alerts.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {alerts.map((alert, i) => (
              <Badge
                key={i}
                variant="outline"
                className={cn(
                  "text-xs font-normal",
                  alert.severity === "error"
                    ? "border-red-500/30 text-red-400 bg-red-500/5"
                    : "border-amber-500/30 text-amber-400 bg-amber-500/5"
                )}
              >
                {alert.severity === "error" ? "⚠" : "⚡"} {alert.message}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
