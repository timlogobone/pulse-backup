import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowRight } from "lucide-react";

interface Props {
  metaSpend: number;
  googleSpend: number;
  metaCpa: number;
  googleCpa: number;
  metaRoas: number;
}

export function UnifiedAllocationEngine({ metaSpend, googleSpend, metaCpa, googleCpa, metaRoas }: Props) {
  const totalSpend = metaSpend + googleSpend;
  if (totalSpend === 0) return null;

  const currentMetaPct = (metaSpend / totalSpend) * 100;
  const currentGooglePct = (googleSpend / totalSpend) * 100;

  // Suggested allocation based on efficiency
  let suggestedMetaPct: number;
  if (metaCpa === 0 && googleCpa === 0) {
    suggestedMetaPct = 50;
  } else if (googleCpa === 0 || googleSpend === 0) {
    suggestedMetaPct = 100;
  } else if (metaCpa === 0) {
    suggestedMetaPct = 0;
  } else {
    // Inverse CPA weighting (lower CPA = higher allocation)
    const metaEfficiency = 1 / metaCpa;
    const googleEfficiency = 1 / googleCpa;
    suggestedMetaPct = (metaEfficiency / (metaEfficiency + googleEfficiency)) * 100;

    // Boost Meta if ROAS > 2
    if (metaRoas > 2) {
      suggestedMetaPct = Math.min(suggestedMetaPct + 10, 95);
    }
  }
  const suggestedGooglePct = 100 - suggestedMetaPct;

  const diff = Math.abs(currentMetaPct - suggestedMetaPct);
  const needsAction = diff > 10;

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Motor de Alocação</CardTitle>
        <p className="text-xs text-muted-foreground">Sugestão baseada na eficiência (CPA inverso ponderado) dos últimos dados.</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current vs Suggested */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
          {/* Current */}
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground font-medium">Atual</p>
            <div className="flex h-4 rounded-full overflow-hidden">
              <div className="bg-blue-500/70" style={{ width: `${currentMetaPct}%` }} />
              <div className="bg-green-500/70" style={{ width: `${currentGooglePct}%` }} />
            </div>
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>Meta {currentMetaPct.toFixed(0)}%</span>
              <span>Google {currentGooglePct.toFixed(0)}%</span>
            </div>
          </div>

          {/* Arrow */}
          <div className="flex justify-center">
            <ArrowRight className={`h-5 w-5 ${needsAction ? "text-primary" : "text-muted-foreground"}`} />
          </div>

          {/* Suggested */}
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground font-medium">Sugerido</p>
            <div className="flex h-4 rounded-full overflow-hidden">
              <div className="bg-blue-500" style={{ width: `${suggestedMetaPct}%` }} />
              <div className="bg-green-500" style={{ width: `${suggestedGooglePct}%` }} />
            </div>
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>Meta {suggestedMetaPct.toFixed(0)}%</span>
              <span>Google {suggestedGooglePct.toFixed(0)}%</span>
            </div>
          </div>
        </div>

        {needsAction && (
          <div className="rounded-md bg-primary/10 border border-primary/30 px-3 py-2">
            <p className="text-xs text-primary">
              Diferença de {diff.toFixed(0)}pp entre alocação atual e sugerida. {suggestedMetaPct > currentMetaPct ? "Considere aumentar Meta Ads." : "Considere aumentar Google Ads."}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
