import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResponsiveContainer, ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip } from "recharts";
import type { GoogleAdsDailyPoint } from "@/hooks/useGoogleAdsAnalysis";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Props {
  data: GoogleAdsDailyPoint[];
}

const fmtCurrency = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0 }).format(v);

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const dateStr = label ? format(parseISO(label), "dd MMM yyyy", { locale: ptBR }) : "";
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2.5 shadow-lg space-y-1 min-w-[160px]">
      <p className="text-[11px] text-muted-foreground font-medium">{dateStr}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-4">
          <span className="text-xs text-muted-foreground">{p.name}</span>
          <span className="text-xs font-semibold tabular-nums">
            {p.dataKey === "cpa" ? fmtCurrency(p.value) : fmtCurrency(p.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function GoogleAdsTrendChart({ data }: Props) {
  if (data.length < 3) return null;

  const chartData = data.filter(d => d.spend > 0 || d.conversions > 0);

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Tendência Diária — Investimento × CPA</CardTitle>
        <p className="text-xs text-muted-foreground">Área azul = investimento diário. Linha laranja = CPA. Ideal: CPA cair enquanto investimento escala.</p>
      </CardHeader>
      <CardContent className="h-72 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.5} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
              tickFormatter={(v) => format(parseISO(v), "dd/MM")}
            />
            <YAxis
              yAxisId="spend"
              orientation="left"
              tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
              tickFormatter={(v) => `R$${(v / 1000).toFixed(1)}k`}
              width={50}
            />
            <YAxis
              yAxisId="cpa"
              orientation="right"
              tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
              tickFormatter={(v) => `R$${v.toFixed(0)}`}
              width={50}
            />
            <ReTooltip content={<CustomTooltip />} />
            <Area
              yAxisId="spend"
              dataKey="spend"
              name="Investimento"
              fill="hsl(var(--primary))"
              fillOpacity={0.15}
              stroke="hsl(var(--primary))"
              strokeWidth={2}
            />
            <Line
              yAxisId="cpa"
              dataKey="cpa"
              name="CPA"
              stroke="hsl(25 95% 53%)"
              strokeWidth={2}
              dot={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
