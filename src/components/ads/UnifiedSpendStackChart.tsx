import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResponsiveContainer, ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, Legend } from "recharts";
import type { UnifiedDailyPoint } from "@/hooks/useAdsOverview";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Props {
  data: UnifiedDailyPoint[];
}

const fmtCurrency = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0 }).format(v);

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const dateStr = label ? format(parseISO(label), "dd MMM yyyy", { locale: ptBR }) : "";
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2.5 shadow-lg space-y-1 min-w-[180px]">
      <p className="text-[11px] text-muted-foreground font-medium">{dateStr}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: p.color }} />
            <span className="text-xs text-muted-foreground">{p.name}</span>
          </span>
          <span className="text-xs font-semibold tabular-nums">
            {p.dataKey === "roasBlended" ? `${Number(p.value).toFixed(2)}x` : fmtCurrency(Number(p.value))}
          </span>
        </div>
      ))}
    </div>
  );
}

export function UnifiedSpendStackChart({ data }: Props) {
  if (data.length < 3) return null;

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Evolução do Mix de Investimento</CardTitle>
        <p className="text-xs text-muted-foreground">Áreas empilhadas = investimento por canal. Linha = ROAS blended.</p>
      </CardHeader>
      <CardContent className="h-72 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.5} />
            <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => format(parseISO(v), "dd/MM")} />
            <YAxis yAxisId="spend" orientation="left" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `R$${(v / 1000).toFixed(1)}k`} width={50} />
            <YAxis yAxisId="roas" orientation="right" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `${v.toFixed(1)}x`} width={40} />
            <ReTooltip content={<CustomTooltip />} />
            <Area yAxisId="spend" dataKey="spendMeta" name="Meta Ads" stackId="spend" fill="hsl(221 83% 53%)" fillOpacity={0.3} stroke="hsl(221 83% 53%)" strokeWidth={1.5} />
            <Area yAxisId="spend" dataKey="spendGoogle" name="Google Ads" stackId="spend" fill="hsl(142 71% 45%)" fillOpacity={0.3} stroke="hsl(142 71% 45%)" strokeWidth={1.5} />
            <Line yAxisId="roas" dataKey="roasBlended" name="ROAS Blended" stroke="hsl(25 95% 53%)" strokeWidth={2} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
