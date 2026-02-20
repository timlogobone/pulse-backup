import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MetaAdsKpis } from "@/hooks/useMetaAdsAnalysis";

interface Props {
  current: MetaAdsKpis;
}

interface FunnelStep {
  label: string;
  value: number;
  pct: number;
  dropOff: number;
  status: "green" | "yellow" | "red";
}

function getStepStatus(dropOff: number, label: string): "green" | "yellow" | "red" {
  // Different thresholds per step
  if (label === "3s Views") {
    if (dropOff < 70) return "green";
    if (dropOff < 85) return "yellow";
    return "red";
  }
  if (label === "Cliques Link") {
    if (dropOff < 90) return "green";
    if (dropOff < 96) return "yellow";
    return "red";
  }
  if (label === "LP Views") {
    if (dropOff < 30) return "green";
    if (dropOff < 50) return "yellow";
    return "red";
  }
  if (label === "Compras") {
    if (dropOff < 95) return "green";
    if (dropOff < 99) return "yellow";
    return "red";
  }
  return "green";
}

const statusColors = {
  green: { bar: "bg-green-500", text: "text-green-400", dropBg: "bg-green-500/10" },
  yellow: { bar: "bg-yellow-500", text: "text-yellow-400", dropBg: "bg-yellow-500/10" },
  red: { bar: "bg-red-500", text: "text-red-400", dropBg: "bg-red-500/10" },
};

const fmtNum = (v: number) => {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}K`;
  return v.toLocaleString("pt-BR");
};

export function AdsFunnelChart({ current }: Props) {
  const c = current;
  if (c.impressions === 0) return null;

  const rawSteps = [
    { label: "Impressões", value: c.impressions },
    { label: "3s Views", value: c.videoPlays3s },
    { label: "Cliques Link", value: c.linkClicks },
    { label: "LP Views", value: c.landingPageViews },
    { label: "Compras", value: c.purchases },
  ];

  const steps: FunnelStep[] = rawSteps.map((step, i) => {
    const pct = (step.value / c.impressions) * 100;
    const prev = i > 0 ? rawSteps[i - 1].value : step.value;
    const dropOff = prev > 0 ? ((prev - step.value) / prev) * 100 : 0;
    return {
      ...step,
      pct,
      dropOff: i === 0 ? 0 : dropOff,
      status: i === 0 ? "green" : getStepStatus(dropOff, step.label),
    };
  });

  // Use logarithmic scale so impressions don't visually dwarf everything
  const logScale = (val: number) => (val > 0 ? Math.log10(val + 1) : 0);
  const maxLog = logScale(steps[0].value);

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Funil de Conversão</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-1">
          {steps.map((step, i) => {
            const barWidth = maxLog > 0 ? Math.max((logScale(step.value) / maxLog) * 100, 4) : 0;
            const colors = statusColors[step.status];
            return (
              <div key={step.label}>
                {/* Drop-off indicator between steps */}
                {i > 0 && step.dropOff > 0 && (
                  <div className="flex items-center justify-center py-0.5">
                    <span className={`text-[10px] font-medium ${statusColors[step.status].text}`}>
                      ↓ -{step.dropOff.toFixed(1)}%
                    </span>
                  </div>
                )}
                {/* Bar */}
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-20 text-right flex-shrink-0">{step.label}</span>
                  <div className="flex-1 h-8 bg-muted/30 rounded relative overflow-hidden">
                    <div
                      className={`h-full ${colors.bar} rounded transition-all duration-700 ease-out`}
                      style={{ width: `${barWidth}%` }}
                    />
                    <div className="absolute inset-0 flex items-center px-3">
                      <span className="text-xs font-medium text-foreground drop-shadow-sm">
                        {fmtNum(step.value)}
                      </span>
                      <span className="ml-auto text-[10px] text-muted-foreground">
                        {step.pct.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
