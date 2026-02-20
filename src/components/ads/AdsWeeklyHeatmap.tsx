import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MetaAdsWeekly } from "@/hooks/useMetaAdsAnalysis";

interface Props {
  weeks: MetaAdsWeekly[];
}

type MetricConfig = {
  key: string;
  label: string;
  format: (v: number) => string;
  getValue: (w: MetaAdsWeekly) => number;
  /** Higher is better? false = lower is better (like CPM, CPA, Freq) */
  higherIsBetter: boolean;
};

const METRICS: MetricConfig[] = [
  { key: "spend", label: "Spend", format: (v) => `R$ ${(v / 1000).toFixed(1)}k`, getValue: (w) => w.kpis.spend, higherIsBetter: true },
  { key: "roas", label: "ROAS", format: (v) => v.toFixed(2), getValue: (w) => w.kpis.roas, higherIsBetter: true },
  { key: "cpm", label: "CPM", format: (v) => `R$ ${v.toFixed(0)}`, getValue: (w) => w.kpis.cpm, higherIsBetter: false },
  { key: "ctrLink", label: "CTR", format: (v) => `${v.toFixed(2)}%`, getValue: (w) => w.kpis.ctrLink, higherIsBetter: true },
  { key: "cpa", label: "CPA", format: (v) => `R$ ${v.toFixed(0)}`, getValue: (w) => w.kpis.cpa, higherIsBetter: false },
  { key: "frequency", label: "Freq", format: (v) => v.toFixed(1), getValue: (w) => w.kpis.frequency, higherIsBetter: false },
];

function getCellColor(value: number, allValues: number[], higherIsBetter: boolean): string {
  if (allValues.length < 2) return "bg-muted/30";
  const min = Math.min(...allValues);
  const max = Math.max(...allValues);
  if (max === min) return "bg-muted/30";

  // Normalize 0-1
  let normalized = (value - min) / (max - min);
  if (!higherIsBetter) normalized = 1 - normalized;

  if (normalized >= 0.66) return "bg-green-500/15 text-green-300";
  if (normalized >= 0.33) return "bg-yellow-500/10 text-yellow-300";
  return "bg-red-500/15 text-red-400";
}

export function AdsWeeklyHeatmap({ weeks }: Props) {
  const activeWeeks = weeks.filter(w => w.kpis.spend > 0);
  if (activeWeeks.length === 0) return null;

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Evolução Semanal</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr>
              <th className="text-left font-medium text-muted-foreground py-2 pr-4 min-w-[140px]">Semana</th>
              {METRICS.map(m => (
                <th key={m.key} className="text-center font-medium text-muted-foreground py-2 px-2 min-w-[80px]">{m.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {activeWeeks.map((w) => (
              <tr key={w.label} className="border-t border-border/20">
                <td className="py-2 pr-4">
                  <div className="text-xs font-medium">{w.label}</div>
                  <div className="text-[10px] text-muted-foreground">{w.dateRange}</div>
                </td>
                {METRICS.map(m => {
                  const val = m.getValue(w);
                  const allVals = activeWeeks.map(aw => m.getValue(aw));
                  const cellColor = getCellColor(val, allVals, m.higherIsBetter);
                  return (
                    <td key={m.key} className={`text-center py-2 px-2 rounded font-medium tabular-nums ${cellColor}`}>
                      {m.format(val)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
