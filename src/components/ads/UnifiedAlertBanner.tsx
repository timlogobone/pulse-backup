import React from "react";
import { AlertTriangle, AlertCircle, Info } from "lucide-react";

interface Alert {
  severity: "critical" | "warning" | "info";
  message: string;
}

interface Props {
  metaRoas: number;
  googleCpa: number;
  metaSpend: number;
  googleSpend: number;
  metaPct: number;
  googlePct: number;
  googleConversions: number;
  metaConversions: number;
}

function detectAlerts(props: Props): Alert[] {
  const alerts: Alert[] = [];
  const { metaRoas, googleCpa, metaSpend, googleSpend, metaPct, googlePct, googleConversions, metaConversions } = props;

  // CPA vs ROAS arbitrage
  if (metaRoas > 0 && googleCpa > 0 && metaSpend > 0) {
    const metaCpa = metaSpend / Math.max(metaConversions, 1);
    if (googleCpa > metaCpa * 1.5 && googleSpend > 100) {
      alerts.push({ severity: "warning", message: `CPA Google (R$ ${googleCpa.toFixed(0)}) é ${((googleCpa / metaCpa - 1) * 100).toFixed(0)}% maior que CPA Meta (R$ ${metaCpa.toFixed(0)}) — considere realocar budget.` });
    }
  }

  // Zero conversions on Google with spend
  if (googleConversions === 0 && googleSpend > 50) {
    alerts.push({ severity: "critical", message: `Google Ads sem conversões no período com R$ ${googleSpend.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} investidos — avaliar pausar ou reestruturar.` });
  }

  // Imbalanced mix
  if (metaPct > 85 && googleSpend > 0) {
    alerts.push({ severity: "info", message: `${metaPct.toFixed(0)}% do budget está em Meta Ads — considere diversificar para reduzir risco de dependência.` });
  } else if (googlePct > 85 && metaSpend > 0) {
    alerts.push({ severity: "info", message: `${googlePct.toFixed(0)}% do budget está em Google Ads — Meta pode trazer ROAS complementar.` });
  }

  // Good ROAS
  if (metaRoas > 3 && metaSpend > 100) {
    alerts.push({ severity: "info", message: `ROAS Meta em ${metaRoas.toFixed(1)}x — oportunidade de escalar investimento.` });
  }

  return alerts.slice(0, 4);
}

const severityConfig = {
  critical: { icon: AlertTriangle, bg: "bg-red-500/10 border-red-500/30", text: "text-red-400", iconColor: "text-red-500" },
  warning: { icon: AlertCircle, bg: "bg-yellow-500/10 border-yellow-500/30", text: "text-yellow-300", iconColor: "text-yellow-500" },
  info: { icon: Info, bg: "bg-blue-500/10 border-blue-500/30", text: "text-blue-300", iconColor: "text-blue-500" },
};

export function UnifiedAlertBanner(props: Props) {
  const alerts = detectAlerts(props);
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
