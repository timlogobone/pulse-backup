import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip as ReTooltip, CartesianGrid, ReferenceLine } from "recharts";
import type { GoogleAdsDailyPoint } from "@/hooks/useGoogleAdsAnalysis";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Props {
  data: GoogleAdsDailyPoint[];
}

const fmtCurrency = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 }).format(v);

function CustomTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const dateStr = d.date ? format(parseISO(d.date), "dd MMM yyyy", { locale: ptBR }) : "";
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2.5 shadow-lg space-y-1 min-w-[160px]">
      <p className="text-[11px] text-muted-foreground font-medium">{dateStr}</p>
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs text-muted-foreground">Investimento</span>
        <span className="text-xs font-semibold tabular-nums">{fmtCurrency(d.spend)}</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs text-muted-foreground">CPA</span>
        <span className="text-xs font-semibold tabular-nums">{fmtCurrency(d.cpa)}</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs text-muted-foreground">Conversões</span>
        <span className="text-xs font-semibold tabular-nums">{d.conversions}</span>
      </div>
    </div>
  );
}

export function GoogleAdsSpendCpaScatter({ data }: Props) {
  if (data.length < 3) return null;

  const scatterData = data.filter(d => d.spend > 0 && d.conversions > 0);
  if (scatterData.length < 3) return null;

  const avgCpa = scatterData.reduce((s, d) => s + d.cpa, 0) / scatterData.length;
  const cpaValues = scatterData.map(d => d.cpa);
  const p95 = [...cpaValues].sort((a, b) => a - b)[Math.floor(cpaValues.length * 0.95)];
  const yMax = Math.ceil(Math.max(p95 * 1.3, avgCpa * 1.5));

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-base">Spend × CPA</CardTitle>
          <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-4 h-[2px] bg-primary rounded" style={{ borderTop: "2px dashed" }} />
              CPA médio ({fmtCurrency(avgCpa)})
            </span>
            <span>Cada ponto = 1 dia</span>
          </div>
        </div>
        <div className="mt-2 rounded-md bg-muted/40 border border-border/50 px-3 py-2.5">
          <p className="text-xs text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Como ler:</strong> Pontos no <strong>canto inferior</strong> (baixo CPA) são dias eficientes. Pontos no <strong>canto superior direito</strong> (alto spend, alto CPA) indicam desperdício.
          </p>
        </div>
      </CardHeader>
      <CardContent className="h-72 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 15, right: 20, bottom: 25, left: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.5} />
            <XAxis dataKey="spend" type="number" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `R$${(v / 1000).toFixed(1)}k`} label={{ value: "Investimento diário", position: "insideBottom", offset: -15, fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
            <YAxis dataKey="cpa" type="number" domain={[0, yMax]} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v: number) => `R$${v.toFixed(0)}`} width={50} label={{ value: "CPA", angle: -90, position: "insideLeft", offset: 5, fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
            <ReTooltip content={<CustomTooltip />} cursor={{ strokeDasharray: "3 3" }} />
            <ReferenceLine y={avgCpa} stroke="hsl(var(--primary))" strokeDasharray="5 5" strokeWidth={1.5} />
            <Scatter data={scatterData} fill="hsl(var(--primary))" fillOpacity={0.8} r={5} stroke="hsl(var(--primary-foreground))" strokeWidth={1} />
          </ScatterChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
