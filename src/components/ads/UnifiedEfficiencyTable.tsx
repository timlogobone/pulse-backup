import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Props {
  metaSpend: number;
  googleSpend: number;
  metaConversions: number;
  googleConversions: number;
  metaCpa: number;
  googleCpa: number;
  metaCtr: number;
  googleCtr: number;
  metaRoas: number;
}

function TrafficLight({ value, thresholds }: { value: number; thresholds: { good: number; warn: number; invert?: boolean } }) {
  const { good, warn, invert } = thresholds;
  let color: string;
  if (invert) {
    color = value <= good ? "bg-green-500" : value <= warn ? "bg-yellow-500" : "bg-red-500";
  } else {
    color = value >= good ? "bg-green-500" : value >= warn ? "bg-yellow-500" : "bg-red-500";
  }
  return <span className={`inline-block w-2.5 h-2.5 rounded-full ${color}`} />;
}

const fmtCurrency = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0 }).format(v);

export function UnifiedEfficiencyTable(props: Props) {
  const rows = [
    {
      label: "Investimento",
      meta: fmtCurrency(props.metaSpend),
      google: fmtCurrency(props.googleSpend),
      metaLight: null,
      googleLight: null,
    },
    {
      label: "Conversões",
      meta: props.metaConversions.toLocaleString("pt-BR"),
      google: props.googleConversions.toLocaleString("pt-BR"),
      metaLight: { value: props.metaConversions, thresholds: { good: 10, warn: 3 } },
      googleLight: { value: props.googleConversions, thresholds: { good: 5, warn: 1 } },
    },
    {
      label: "CPA",
      meta: fmtCurrency(props.metaCpa),
      google: fmtCurrency(props.googleCpa),
      metaLight: { value: props.metaCpa, thresholds: { good: 50, warn: 100, invert: true } },
      googleLight: { value: props.googleCpa, thresholds: { good: 60, warn: 120, invert: true } },
    },
    {
      label: "CTR",
      meta: `${props.metaCtr.toFixed(2)}%`,
      google: `${props.googleCtr.toFixed(2)}%`,
      metaLight: { value: props.metaCtr, thresholds: { good: 1, warn: 0.5 } },
      googleLight: { value: props.googleCtr, thresholds: { good: 2, warn: 1 } },
    },
    {
      label: "ROAS",
      meta: `${props.metaRoas.toFixed(2)}x`,
      google: "—",
      metaLight: { value: props.metaRoas, thresholds: { good: 2, warn: 1 } },
      googleLight: null,
    },
  ];

  // Recommendation
  let recommendation = "";
  if (props.metaRoas >= 2 && (props.googleCpa === 0 || props.googleCpa > props.metaCpa * 1.3)) {
    recommendation = "Escalar Meta Ads — melhor eficiência.";
  } else if (props.googleCpa > 0 && props.googleCpa < props.metaCpa * 0.8) {
    recommendation = "Realocar para Google — CPA mais eficiente.";
  } else if (props.metaRoas >= 1.5 && props.googleConversions > 0) {
    recommendation = "Manter distribuição — ambos canais contribuem.";
  } else {
    recommendation = "Revisar ambos canais — performance abaixo do ideal.";
  }

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Eficiência Cruzada</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50">
                <th className="text-left py-2 text-xs text-muted-foreground font-medium">Métrica</th>
                <th className="text-right py-2 text-xs text-muted-foreground font-medium">Meta Ads</th>
                <th className="text-right py-2 text-xs text-muted-foreground font-medium">Google Ads</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-b border-border/30">
                  <td className="py-2.5 text-xs text-muted-foreground">{row.label}</td>
                  <td className="py-2.5 text-right">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium tabular-nums">
                      {row.metaLight && <TrafficLight value={row.metaLight.value} thresholds={row.metaLight.thresholds as any} />}
                      {row.meta}
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium tabular-nums">
                      {row.googleLight && <TrafficLight value={row.googleLight.value} thresholds={row.googleLight.thresholds as any} />}
                      {row.google}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 rounded-md bg-muted/40 border border-border/50 px-3 py-2">
          <p className="text-xs text-muted-foreground"><strong className="text-foreground">Recomendação:</strong> {recommendation}</p>
        </div>
      </CardContent>
    </Card>
  );
}
