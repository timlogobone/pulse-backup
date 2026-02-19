import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, TrendingDown, TrendingUp, ArrowRight } from "lucide-react";
import type { MetaAdsKpis } from "@/hooks/useMetaAdsAnalysis";

interface Props {
  current: MetaAdsKpis;
  comparison: MetaAdsKpis | null;
}

interface Hypothesis {
  problem: string;
  cause: string;
  evidence: string;
  probability: "alta" | "média" | "baixa";
  action: string;
}

function generateHypotheses(c: MetaAdsKpis, p: MetaAdsKpis | null): Hypothesis[] {
  if (!p) return [];

  const hypotheses: Hypothesis[] = [];
  const roasDelta = p.roas > 0 ? ((c.roas - p.roas) / p.roas) * 100 : 0;
  const cpmDelta = p.cpm > 0 ? ((c.cpm - p.cpm) / p.cpm) * 100 : 0;
  const ctrDelta = p.ctrLink > 0 ? ((c.ctrLink - p.ctrLink) / p.ctrLink) * 100 : 0;
  const freqDelta = p.frequency > 0 ? ((c.frequency - p.frequency) / p.frequency) * 100 : 0;
  const thumbDelta = p.thumbStopRatio > 0 ? ((c.thumbStopRatio - p.thumbStopRatio) / p.thumbStopRatio) * 100 : 0;

  // ROAS caiu
  if (roasDelta < -5) {
    if (cpmDelta > 10) {
      hypotheses.push({
        problem: "ROAS em queda",
        cause: "CPM subiu significativamente",
        evidence: `CPM: ${cpmDelta > 0 ? "+" : ""}${cpmDelta.toFixed(1)}% | ROAS: ${roasDelta.toFixed(1)}%`,
        probability: cpmDelta > 20 ? "alta" : "média",
        action: "Revisar segmentação e frequência. Testar novos públicos.",
      });
    }
    if (ctrDelta < -10) {
      hypotheses.push({
        problem: "ROAS em queda",
        cause: "CTR Link caindo — criativos perdendo efetividade",
        evidence: `CTR Link: ${ctrDelta.toFixed(1)}% | ROAS: ${roasDelta.toFixed(1)}%`,
        probability: "alta",
        action: "Refresh criativo urgente. Testar novos hooks e formatos.",
      });
    }
    if (cpmDelta <= 10 && ctrDelta >= -5) {
      hypotheses.push({
        problem: "ROAS em queda",
        cause: "Conversão no site pode estar baixa (funil pós-clique)",
        evidence: `CPM estável (${cpmDelta.toFixed(1)}%), CTR ok — problema no funil`,
        probability: "média",
        action: "Verificar landing page, checkout e oferta.",
      });
    }
  }

  // CTR caindo
  if (ctrDelta < -10) {
    if (freqDelta > 15) {
      hypotheses.push({
        problem: "CTR em queda",
        cause: "Saturação criativa — frequência alta",
        evidence: `Frequência: ${freqDelta > 0 ? "+" : ""}${freqDelta.toFixed(1)}% | CTR: ${ctrDelta.toFixed(1)}%`,
        probability: "alta",
        action: "Pausar criativos com freq > 3. Criar novas variações.",
      });
    }
    if (thumbDelta < -10) {
      hypotheses.push({
        problem: "CTR em queda",
        cause: "Hook fraco — ThumbStop Ratio caindo",
        evidence: `ThumbStop: ${thumbDelta.toFixed(1)}% | CTR: ${ctrDelta.toFixed(1)}%`,
        probability: "alta",
        action: "Testar novos primeiros 3 segundos do vídeo.",
      });
    }
  }

  // CPM subindo
  if (cpmDelta > 15) {
    if (freqDelta > 10) {
      hypotheses.push({
        problem: "CPM subindo",
        cause: "Público saturado — frequência alta",
        evidence: `Frequência: +${freqDelta.toFixed(1)}% | CPM: +${cpmDelta.toFixed(1)}%`,
        probability: "alta",
        action: "Expandir audiência ou excluir públicos saturados.",
      });
    } else {
      hypotheses.push({
        problem: "CPM subindo",
        cause: "Aumento de competição no leilão",
        evidence: `CPM: +${cpmDelta.toFixed(1)}% (frequência estável)`,
        probability: "média",
        action: "Diversificar formatos e posicionamentos.",
      });
    }
  }

  // Sort by probability
  const probOrder = { alta: 0, "média": 1, baixa: 2 };
  return hypotheses.sort((a, b) => probOrder[a.probability] - probOrder[b.probability]).slice(0, 5);
}

export function AdsDecisionTree({ current, comparison }: Props) {
  const hypotheses = generateHypotheses(current, comparison);

  if (hypotheses.length === 0) {
    return (
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Causas Prováveis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {comparison ? "Sem anomalias significativas detectadas no período." : "Selecione um comparativo para ativar a análise de causas."}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <AlertTriangle className="h-4 w-4" />
          Causas Prováveis
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {hypotheses.map((h, i) => (
          <div key={i} className="p-3 rounded-lg border border-border/50 bg-muted/20 space-y-2">
            <div className="flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-destructive flex-shrink-0" />
              <span className="font-medium text-sm">{h.problem}</span>
              <ArrowRight className="h-3 w-3 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">{h.cause}</span>
              <Badge variant={h.probability === "alta" ? "destructive" : h.probability === "média" ? "secondary" : "outline"} className="text-[10px] ml-auto">
                {h.probability}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground tabular-nums">{h.evidence}</p>
            <p className="text-xs text-primary">→ {h.action}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
