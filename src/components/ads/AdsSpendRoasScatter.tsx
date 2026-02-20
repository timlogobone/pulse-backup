import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from "recharts";
import type { MetaAdsDailyPoint } from "@/hooks/useMetaAdsAnalysis";

interface Props {
  data: MetaAdsDailyPoint[];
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

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Spend × ROAS</CardTitle>
          <span className="text-xs text-muted-foreground">Cada ponto = 1 dia · Linha = ROAS médio ({avgRoas.toFixed(2)})</span>
        </div>
      </CardHeader>
      <CardContent className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 10, right: 10, bottom: 10, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis
              dataKey="spend"
              type="number"
              name="Invest"
              tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
              tickFormatter={(v) => `R$${(v / 1000).toFixed(1)}k`}
              label={{ value: "Investimento", position: "insideBottom", offset: -5, fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
            />
            <YAxis
              dataKey="roas"
              type="number"
              name="ROAS"
              tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
              tickFormatter={(v) => v.toFixed(1)}
              width={35}
              label={{ value: "ROAS", angle: -90, position: "insideLeft", fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
            />
            <Tooltip
              contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
              formatter={(value: number, name: string) => {
                if (name === "Invest") return [`R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`, "Invest"];
                return [value.toFixed(2), "ROAS"];
              }}
              labelFormatter={() => ""}
            />
            <ReferenceLine y={avgRoas} stroke="hsl(var(--primary))" strokeDasharray="5 5" strokeWidth={1.5} />
            <ReferenceLine y={1} stroke="hsl(var(--destructive))" strokeDasharray="3 3" strokeWidth={1} opacity={0.5} />
            <Scatter data={scatterData} fill="hsl(var(--primary))" fillOpacity={0.7} r={4} />
          </ScatterChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
