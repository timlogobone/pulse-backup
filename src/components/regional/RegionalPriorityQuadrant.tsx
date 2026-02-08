import React, { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScatterChart, Scatter, XAxis, YAxis, ResponsiveContainer, ReferenceLine, Cell, Tooltip as RechartsTooltip } from "recharts";
import { RegionalPerformanceData, STATE_NAMES } from "@/hooks/useRegionalAdsPerformance";
import { QuadrantType, QUADRANT_CONFIG, REGIONAL_BENCHMARKS } from "@/lib/regionalConstants";
import { cn } from "@/lib/utils";

interface RegionalPriorityQuadrantProps {
  data: RegionalPerformanceData[];
  onStateClick: (state: RegionalPerformanceData) => void;
  totalRevenue: number;
}

interface QuadrantDataPoint {
  state: string;
  stateName: string;
  revenue: number;
  marginPct: number;
  quadrant: QuadrantType;
  original: RegionalPerformanceData;
}

function getQuadrant(revenue: number, marginPct: number, medianRevenue: number): QuadrantType {
  const isHighRevenue = revenue >= medianRevenue;
  const isGoodMargin = marginPct <= REGIONAL_BENCHMARKS.GOOD_ADS_MARGIN_PCT;
  const isBadMargin = marginPct >= REGIONAL_BENCHMARKS.BAD_ADS_MARGIN_PCT;

  if (isHighRevenue && isGoodMargin) return "escalar";
  if (isHighRevenue && isBadMargin) return "otimizar";
  if (!isHighRevenue && isGoodMargin) return "testar";
  if (!isHighRevenue && isBadMargin) return "cortar";
  
  // Middle zone - assign based on closest threshold
  if (isHighRevenue) return "otimizar";
  return "testar";
}

const QUADRANT_COLORS: Record<QuadrantType, string> = {
  escalar: "#10b981",   // emerald-500
  otimizar: "#eab308",  // yellow-500
  testar: "#3b82f6",    // blue-500
  cortar: "#ef4444",    // red-500
  anomalia: "#a855f7",  // purple-500
};

function CustomTooltip({ active, payload }: any) {
  if (!active || !payload?.[0]) return null;
  
  const data = payload[0].payload as QuadrantDataPoint;
  const config = QUADRANT_CONFIG[data.quadrant];

  return (
    <div className="bg-popover border border-border rounded-lg p-3 shadow-lg">
      <p className="font-semibold text-foreground">
        {data.state} - {data.stateName}
      </p>
      <div className="text-sm text-muted-foreground mt-1 space-y-1">
        <p>Vendas: R$ {data.revenue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
        <p>Margem Ads: {data.marginPct.toFixed(1)}%</p>
        <p className={cn("font-medium", config.color)}>
          Quadrante: {config.label}
        </p>
      </div>
    </div>
  );
}

export function RegionalPriorityQuadrant({ data, onStateClick, totalRevenue }: RegionalPriorityQuadrantProps) {
  const { chartData, medianRevenue, maxRevenue, maxMargin } = useMemo(() => {
    if (data.length === 0) {
      return { chartData: [], medianRevenue: 0, maxRevenue: 0, maxMargin: 0 };
    }

    // Calculate median revenue
    const sortedRevenues = [...data].sort((a, b) => a.revenue - b.revenue);
    const mid = Math.floor(sortedRevenues.length / 2);
    const median = sortedRevenues.length % 2 !== 0
      ? sortedRevenues[mid].revenue
      : (sortedRevenues[mid - 1].revenue + sortedRevenues[mid].revenue) / 2;

    const points: QuadrantDataPoint[] = data
      .filter(d => d.revenue > 0 || d.estimatedSpend > 0)
      .map((d) => ({
        state: d.state,
        stateName: d.stateName,
        revenue: d.revenue,
        marginPct: d.marginPct,
        quadrant: getQuadrant(d.revenue, d.marginPct, median),
        original: d,
      }));

    const maxRev = Math.max(...points.map(p => p.revenue), 1);
    const maxMar = Math.max(...points.map(p => p.marginPct), 50);

    return {
      chartData: points,
      medianRevenue: median,
      maxRevenue: maxRev,
      maxMargin: maxMar,
    };
  }, [data]);

  if (chartData.length === 0) {
    return null;
  }

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center justify-between">
          <span>Mapa de Prioridade</span>
          <div className="flex gap-3 text-xs font-normal">
            {(["escalar", "otimizar", "testar", "cortar"] as QuadrantType[]).map((q) => (
              <div key={q} className="flex items-center gap-1">
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: QUADRANT_COLORS[q] }}
                />
                <span className="text-muted-foreground">{QUADRANT_CONFIG[q].label}</span>
              </div>
            ))}
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px] relative">
          {/* Quadrant labels */}
          <div className="absolute inset-0 pointer-events-none z-10">
            <div className="absolute top-2 left-8 text-xs text-muted-foreground/50">
              Bom margem + Baixa venda = TESTAR
            </div>
            <div className="absolute top-2 right-2 text-xs text-muted-foreground/50">
              Bom margem + Alta venda = ESCALAR
            </div>
            <div className="absolute bottom-8 left-8 text-xs text-muted-foreground/50">
              Ruim margem + Baixa venda = CORTAR
            </div>
            <div className="absolute bottom-8 right-2 text-xs text-muted-foreground/50">
              Ruim margem + Alta venda = OTIMIZAR
            </div>
          </div>

          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 20, right: 20, bottom: 40, left: 60 }}>
              <XAxis
                type="number"
                dataKey="revenue"
                name="Vendas"
                domain={[0, maxRevenue * 1.1]}
                tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}K`}
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                axisLine={{ stroke: "hsl(var(--border))" }}
                label={{
                  value: "Vendas (R$)",
                  position: "bottom",
                  offset: 20,
                  fill: "hsl(var(--muted-foreground))",
                  fontSize: 11,
                }}
              />
              <YAxis
                type="number"
                dataKey="marginPct"
                name="Margem Ads %"
                domain={[0, Math.max(maxMargin * 1.1, 50)]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                axisLine={{ stroke: "hsl(var(--border))" }}
                reversed
                label={{
                  value: "Margem Ads % (menor é melhor)",
                  angle: -90,
                  position: "insideLeft",
                  offset: -45,
                  fill: "hsl(var(--muted-foreground))",
                  fontSize: 11,
                }}
              />
              
              {/* Reference lines for quadrant division */}
              <ReferenceLine
                x={medianRevenue}
                stroke="hsl(var(--border))"
                strokeDasharray="4 4"
              />
              <ReferenceLine
                y={REGIONAL_BENCHMARKS.GOOD_ADS_MARGIN_PCT}
                stroke="hsl(var(--border))"
                strokeDasharray="4 4"
              />

              <RechartsTooltip content={<CustomTooltip />} />

              <Scatter
                data={chartData}
                onClick={(data) => data && onStateClick(data.original)}
                cursor="pointer"
              >
                {chartData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={QUADRANT_COLORS[entry.quadrant]}
                    fillOpacity={0.8}
                    stroke={QUADRANT_COLORS[entry.quadrant]}
                    strokeWidth={1}
                    r={8}
                  />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </div>
        
        <p className="text-xs text-muted-foreground text-center mt-2">
          Clique em um ponto para ver detalhes do estado. Eixo Y invertido: margem baixa (boa) no topo.
        </p>
      </CardContent>
    </Card>
  );
}
