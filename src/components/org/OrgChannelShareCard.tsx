import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Info } from "lucide-react";
import { formatCurrency } from "@/lib/constants";
import type { ChannelShare } from "@/hooks/useOrgStrategicMetrics";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  Legend,
} from "recharts";

interface OrgChannelShareCardProps {
  channelShares: ChannelShare[];
  totals: { metaSpend: number; googleSpend: number; tiktokSpend: number };
}

export function OrgChannelShareCard({ channelShares, totals }: OrgChannelShareCardProps) {
  const totalAll = totals.metaSpend + totals.googleSpend + totals.tiktokSpend;

  const chartData = channelShares.slice(0, 10).map((c) => ({
    name: c.accountName.length > 15 ? c.accountName.slice(0, 15) + "…" : c.accountName,
    Meta: c.metaPct,
    Google: c.googlePct,
    TikTok: c.tiktokPct,
  }));

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          Share of Wallet por Canal
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger><Info className="h-3.5 w-3.5 text-muted-foreground" /></TooltipTrigger>
              <TooltipContent className="max-w-xs text-xs">
                Distribuição percentual do investimento em mídia paga por canal (Meta, Google, TikTok) para cada conta.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Consolidated summary */}
        <div className="flex gap-4 mb-4 text-xs">
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />
            <span className="text-muted-foreground">Meta</span>
            <span className="font-medium tabular-nums">
              {totalAll > 0 ? ((totals.metaSpend / totalAll) * 100).toFixed(0) : 0}%
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-muted-foreground">Google</span>
            <span className="font-medium tabular-nums">
              {totalAll > 0 ? ((totals.googleSpend / totalAll) * 100).toFixed(0) : 0}%
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-pink-500" />
            <span className="text-muted-foreground">TikTok</span>
            <span className="font-medium tabular-nums">
              {totalAll > 0 ? ((totals.tiktokSpend / totalAll) * 100).toFixed(0) : 0}%
            </span>
          </div>
        </div>

        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData} layout="vertical" barSize={14}>
              <XAxis
                type="number"
                domain={[0, 100]}
                tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                tickFormatter={(v) => `${v}%`}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                dataKey="name"
                type="category"
                tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                width={100}
                tickLine={false}
                axisLine={false}
              />
              <RechartsTooltip
                contentStyle={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "var(--radius)",
                  fontSize: 11,
                }}
                formatter={(value: number) => [`${value.toFixed(1)}%`]}
              />
              <Bar dataKey="Meta" stackId="a" fill="hsl(210, 80%, 55%)" radius={[0, 0, 0, 0]} />
              <Bar dataKey="Google" stackId="a" fill="hsl(150, 60%, 45%)" />
              <Bar dataKey="TikTok" stackId="a" fill="hsl(330, 70%, 55%)" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-xs text-muted-foreground text-center py-8">Sem dados de investimento no período.</p>
        )}
      </CardContent>
    </Card>
  );
}
