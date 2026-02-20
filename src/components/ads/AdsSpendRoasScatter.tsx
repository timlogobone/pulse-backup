import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip as ReTooltip, CartesianGrid, ReferenceLine } from "recharts";
import type { MetaAdsDailyPoint } from "@/hooks/useMetaAdsAnalysis";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Props {
  data: MetaAdsDailyPoint[];
}

const fmtCurrency = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 }).format(v);

// Custom tooltip component
function CustomTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const dateStr = d.date
    ? format(parseISO(d.date), "dd MMM yyyy", { locale: ptBR })
    : "";

  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2.5 shadow-lg space-y-1 min-w-[160px]">
      <p className="text-[11px] text-muted-foreground font-medium">{dateStr}</p>
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs text-muted-foreground">Investimento</span>
        <span className="text-xs font-semibold tabular-nums">{fmtCurrency(d.spend)}</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs text-muted-foreground">ROAS</span>
        <span className="text-xs font-semibold tabular-nums">{d.roas.toFixed(2)}x</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs text-muted-foreground">Receita</span>
        <span className="text-xs font-semibold tabular-nums">{fmtCurrency(d.spend * d.roas)}</span>
      </div>
    </div>
  );
}

export function AdsSpendRoasScatter({ data }: Props) {
  if (data.length < 3) return null;

  const scatterData = data
    .filter(d => d.spend > 0)
    .map(d => ({
      spend: d.spend,
      roas: d.revenue > 0 && d.spend > 0 ? d.revenue / d.spend : 0,
      date: d.date,
    }));

  if (scatterData.length < 3) return null;

  const avgRoas = scatterData.reduce((s, d) => s + d.roas, 0) / scatterData.length;

  // Clamp Y-axis to reduce outlier distortion
  const roasValues = scatterData.map(d => d.roas);
  const p95 = [...roasValues].sort((a, b) => a - b)[Math.floor(roasValues.length * 0.95)];
  const yMax = Math.ceil(Math.max(p95 * 1.3, avgRoas * 1.5, 2));

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-base">Spend × ROAS</CardTitle>
          <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-4 h-[2px] bg-primary rounded" style={{ borderTop: "2px dashed" }} />
              ROAS médio ({avgRoas.toFixed(2)})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-4 h-[2px] bg-destructive/50 rounded" style={{ borderTop: "2px dashed" }} />
              Breakeven (1.0)
            </span>
            <span>Cada ponto = 1 dia</span>
          </div>
        </div>
        <div className="mt-2 rounded-md bg-muted/40 border border-border/50 px-3 py-2.5 space-y-1.5">
          <p className="text-xs text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Como ler:</strong> Cada ponto representa um dia. O eixo horizontal (→) mostra quanto foi investido e o vertical (↑) o ROAS obtido.
            A <span className="text-primary font-medium">linha tracejada azul</span> é o ROAS médio do período e a <span className="text-destructive font-medium">linha vermelha</span> marca ROAS = 1 (breakeven — abaixo disso, você perde dinheiro).
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Como usar:</strong> Procure o "ponto de saturação" — se à medida que o investimento cresce os pontos caem abaixo da média, significa que escalar mais budget está gerando retorno decrescente.
            Pontos no <strong>canto superior esquerdo</strong> (baixo gasto, alto ROAS) são os dias mais eficientes. Pontos no <strong>canto inferior direito</strong> (alto gasto, baixo ROAS) indicam desperdício de verba.
          </p>
        </div>
      </CardHeader>
      <CardContent className="h-80 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 15, right: 20, bottom: 25, left: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.5} />
            <XAxis
              dataKey="spend"
              type="number"
              name="Invest"
              tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
              tickFormatter={(v) => `R$${(v / 1000).toFixed(1)}k`}
              label={{ value: "Investimento diário", position: "insideBottom", offset: -15, fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
            />
            <YAxis
              dataKey="roas"
              type="number"
              name="ROAS"
              domain={[0, yMax]}
              tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
              tickFormatter={(v: number) => `${v.toFixed(1)}x`}
              width={40}
              label={{ value: "ROAS", angle: -90, position: "insideLeft", offset: 5, fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
            />
            <ReTooltip content={<CustomTooltip />} cursor={{ strokeDasharray: "3 3", stroke: "hsl(var(--muted-foreground))", strokeWidth: 0.5 }} />
            <ReferenceLine y={avgRoas} stroke="hsl(var(--primary))" strokeDasharray="5 5" strokeWidth={1.5} />
            <ReferenceLine y={1} stroke="hsl(var(--destructive))" strokeDasharray="3 3" strokeWidth={1} opacity={0.5} />
            {/* Zone fill: below breakeven = danger zone */}
            <Scatter
              data={scatterData}
              fill="hsl(var(--primary))"
              fillOpacity={0.8}
              r={5}
              stroke="hsl(var(--primary-foreground))"
              strokeWidth={1}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
