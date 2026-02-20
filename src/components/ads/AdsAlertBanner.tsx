import React from "react";
import { AlertTriangle, AlertCircle, Info } from "lucide-react";
import type { MetaAdsKpis, MetaAdCreative, MetaAdsDailyPoint } from "@/hooks/useMetaAdsAnalysis";

interface Alert {
  severity: "critical" | "warning" | "info";
  message: string;
}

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

function detectAlerts(current: MetaAdsKpis, comparison: MetaAdsKpis | null, creatives: MetaAdCreative[], dailySeries: MetaAdsDailyPoint[]): Alert[] {
  const alerts: Alert[] = [];

  // CPM trend (last 7 days)
  if (dailySeries.length >= 7) {
    const last7 = dailySeries.slice(-7);
    const firstHalf = last7.slice(0, 3).reduce((s, d) => s + d.cpm, 0) / 3;
    const secondHalf = last7.slice(-3).reduce((s, d) => s + d.cpm, 0) / 3;
    if (firstHalf > 0) {
      const change = ((secondHalf - firstHalf) / firstHalf) * 100;
      if (change > 25) alerts.push({ severity: "critical", message: `CPM subiu ${change.toFixed(0)}% nos últimos 7 dias — possível saturação de audiência.` });
      else if (change > 15) alerts.push({ severity: "warning", message: `CPM subiu ${change.toFixed(0)}% nos últimos 7 dias — monitorar.` });
    }
  }

  // Comparison-based alerts
  if (comparison && comparison.roas > 0) {
    const roasChange = ((current.roas - comparison.roas) / comparison.roas) * 100;
    if (roasChange < -25) alerts.push({ severity: "critical", message: `ROAS caiu ${Math.abs(roasChange).toFixed(0)}% vs período anterior — verificar criativos e landing page.` });
    else if (roasChange < -10) alerts.push({ severity: "warning", message: `ROAS caiu ${Math.abs(roasChange).toFixed(0)}% vs período anterior.` });
  }

  // Frequency
  if (current.frequency > 3.5) alerts.push({ severity: "critical", message: `Frequência média em ${current.frequency.toFixed(1)} — audiência saturada. Renovar criativos urgente.` });
  else if (current.frequency > 2.8) alerts.push({ severity: "warning", message: `Frequência em ${current.frequency.toFixed(1)} — próximo do limiar de saturação.` });

  // Creatives to pause
  if (creatives.length > 0) {
    const pauseCreatives = creatives.filter(c => getAiStatus(c) === "Pausar");
    if (pauseCreatives.length > 0) {
      const topPause = pauseCreatives.sort((a, b) => b.spend - a.spend)[0];
      if (pauseCreatives.length >= 3) {
        alerts.push({ severity: "warning", message: `${pauseCreatives.length} criativos com status "Pausar" — investimento desperdiçado em R$ ${pauseCreatives.reduce((s, c) => s + c.spend, 0).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}.` });
      }
    }
  }

  // ROAS dropping to zero territory
  if (current.roas < 1 && current.spend > 100) {
    alerts.push({ severity: "critical", message: `ROAS abaixo de 1.0 (${current.roas.toFixed(2)}) — operação no prejuízo.` });
  }

  // Good news
  if (comparison && comparison.roas > 0) {
    const roasChange = ((current.roas - comparison.roas) / comparison.roas) * 100;
    if (roasChange > 20) alerts.push({ severity: "info", message: `ROAS subiu ${roasChange.toFixed(0)}% vs anterior — escalar criativos vencedores.` });
  }

  return alerts.slice(0, 4);
}

const severityConfig = {
  critical: { icon: AlertTriangle, bg: "bg-red-500/10 border-red-500/30", text: "text-red-400", iconColor: "text-red-500" },
  warning: { icon: AlertCircle, bg: "bg-yellow-500/10 border-yellow-500/30", text: "text-yellow-300", iconColor: "text-yellow-500" },
  info: { icon: Info, bg: "bg-blue-500/10 border-blue-500/30", text: "text-blue-300", iconColor: "text-blue-500" },
};

export function AdsAlertBanner({ current, comparison, creatives, dailySeries }: Props) {
  const alerts = detectAlerts(current, comparison, creatives, dailySeries);

  if (alerts.length === 0) return null;

  return (
    <div className="space-y-2">
      {alerts.map((alert, i) => {
        const config = severityConfig[alert.severity];
        const Icon = config.icon;
        return (
          <div key={i} className={`flex items-start gap-3 px-4 py-3 rounded-lg border ${config.bg}`}>
            <Icon className={`h-4 w-4 mt-0.5 flex-shrink-0 ${config.iconColor}`} />
            <p className={`text-xs leading-relaxed ${config.text}`}>{alert.message}</p>
          </div>
        );
      })}
    </div>
  );
}
