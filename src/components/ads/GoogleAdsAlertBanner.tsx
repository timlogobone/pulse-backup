import React from "react";
import { AlertTriangle, AlertCircle, Info } from "lucide-react";
import type { GoogleAdsKpis, GoogleAdsDailyPoint } from "@/hooks/useGoogleAdsAnalysis";

interface Alert {
  severity: "critical" | "warning" | "info";
  message: string;
}

interface Props {
  current: GoogleAdsKpis;
  comparison: GoogleAdsKpis | null;
  dailySeries: GoogleAdsDailyPoint[];
}

function detectAlerts(current: GoogleAdsKpis, comparison: GoogleAdsKpis | null, dailySeries: GoogleAdsDailyPoint[]): Alert[] {
  const alerts: Alert[] = [];

  // CPA rising >20%
  if (comparison && comparison.cpa > 0) {
    const cpaChange = ((current.cpa - comparison.cpa) / comparison.cpa) * 100;
    if (cpaChange > 30) alerts.push({ severity: "critical", message: `CPA subiu ${cpaChange.toFixed(0)}% vs período anterior — revisar campanhas e palavras-chave.` });
    else if (cpaChange > 15) alerts.push({ severity: "warning", message: `CPA subiu ${cpaChange.toFixed(0)}% vs período anterior.` });
  }

  // Conversions dropping
  if (comparison && comparison.conversions > 0) {
    const convChange = ((current.conversions - comparison.conversions) / comparison.conversions) * 100;
    if (convChange < -30) alerts.push({ severity: "critical", message: `Conversões caíram ${Math.abs(convChange).toFixed(0)}% vs anterior — verificar tracking e landing pages.` });
    else if (convChange < -15) alerts.push({ severity: "warning", message: `Conversões caíram ${Math.abs(convChange).toFixed(0)}% vs anterior.` });
  }

  // CTR below 1%
  if (current.ctr < 1 && current.impressions > 500) {
    alerts.push({ severity: "warning", message: `CTR em ${current.ctr.toFixed(2)}% — abaixo do benchmark. Revisar anúncios e extensões.` });
  }

  // Spend without conversions
  if (dailySeries.length >= 3) {
    const recentWaste = dailySeries.slice(-7).filter(d => d.spend > 10 && d.conversions === 0);
    if (recentWaste.length >= 3) {
      const wasteSpend = recentWaste.reduce((s, d) => s + d.spend, 0);
      alerts.push({ severity: "critical", message: `${recentWaste.length} dias recentes sem conversão — R$ ${wasteSpend.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} desperdiçados.` });
    }
  }

  // Good news
  if (comparison && comparison.cpa > 0) {
    const cpaChange = ((current.cpa - comparison.cpa) / comparison.cpa) * 100;
    if (cpaChange < -20) alerts.push({ severity: "info", message: `CPA caiu ${Math.abs(cpaChange).toFixed(0)}% — eficiência melhorando. Considere escalar.` });
  }

  return alerts.slice(0, 4);
}

const severityConfig = {
  critical: { icon: AlertTriangle, bg: "bg-red-500/10 border-red-500/30", text: "text-red-400", iconColor: "text-red-500" },
  warning: { icon: AlertCircle, bg: "bg-yellow-500/10 border-yellow-500/30", text: "text-yellow-300", iconColor: "text-yellow-500" },
  info: { icon: Info, bg: "bg-blue-500/10 border-blue-500/30", text: "text-blue-300", iconColor: "text-blue-500" },
};

export function GoogleAdsAlertBanner({ current, comparison, dailySeries }: Props) {
  const alerts = detectAlerts(current, comparison, dailySeries);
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
