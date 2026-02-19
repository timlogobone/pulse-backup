import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import type { MetaAdsDailyPoint } from "@/hooks/useMetaAdsAnalysis";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Props {
  data: MetaAdsDailyPoint[];
}

const CHARTS = [
  { key: "cpm", label: "CPM", color: "hsl(var(--primary))", prefix: "R$ " },
  { key: "ctrLink", label: "CTR Link", color: "hsl(var(--chart-2))", suffix: "%" },
  { key: "thumbStopRatio", label: "ThumbStop Ratio", color: "hsl(var(--chart-3))", suffix: "%" },
  { key: "hookConnectRate", label: "Hook/Connect Rate", color: "hsl(var(--chart-4))", suffix: "%" },
  { key: "frequency", label: "Frequência", color: "hsl(var(--chart-5))", suffix: "" },
];

export function AdsTimeSeriesCharts({ data }: Props) {
  if (!data.length) return null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {CHARTS.map((chart) => (
        <Card key={chart.key} className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">{chart.label}</CardTitle>
          </CardHeader>
          <CardContent className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(v) => format(parseISO(v), "dd/MM", { locale: ptBR })}
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  width={45}
                  tickFormatter={(v) => `${chart.prefix || ""}${Number(v).toFixed(1)}${chart.suffix || ""}`}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                  labelFormatter={(v) => format(parseISO(v as string), "dd/MM/yyyy", { locale: ptBR })}
                  formatter={(v: number) => [`${chart.prefix || ""}${v.toFixed(2)}${chart.suffix || ""}`, chart.label]}
                />
                <Line type="monotone" dataKey={chart.key} stroke={chart.color} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
