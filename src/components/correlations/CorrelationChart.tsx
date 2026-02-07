import React from "react";
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { CorrelationResult } from "@/hooks/useCorrelationAnalysis";
import { cn } from "@/lib/utils";

interface CorrelationChartProps {
  result: CorrelationResult;
}

function formatValue(value: number): string {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return value.toFixed(0);
}

function CustomTooltip({ active, payload }: any) {
  if (!active || !payload || !payload.length) return null;

  const data = payload[0].payload;
  return (
    <div className="bg-popover border border-border rounded-lg shadow-lg p-3 text-sm">
      <p className="text-muted-foreground mb-1">{data.date}</p>
      <p className="text-foreground">
        X: <span className="font-medium tabular-nums">{formatValue(data.x)}</span>
      </p>
      <p className="text-foreground">
        Y: <span className="font-medium tabular-nums">{formatValue(data.y)}</span>
      </p>
    </div>
  );
}

export function CorrelationChart({ result }: CorrelationChartProps) {
  const { pair, data, correlation, interpretation, strength, direction } = result;

  // Calculate trend line (linear regression)
  const trendLine = React.useMemo(() => {
    if (data.length < 2) return null;

    const n = data.length;
    const sumX = data.reduce((acc, p) => acc + p.x, 0);
    const sumY = data.reduce((acc, p) => acc + p.y, 0);
    const sumXY = data.reduce((acc, p) => acc + p.x * p.y, 0);
    const sumX2 = data.reduce((acc, p) => acc + p.x * p.x, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    const minX = Math.min(...data.map((p) => p.x));
    const maxX = Math.max(...data.map((p) => p.x));

    return {
      start: { x: minX, y: slope * minX + intercept },
      end: { x: maxX, y: slope * maxX + intercept },
    };
  }, [data]);

  const getStrengthColor = () => {
    if (strength === "strong") return "bg-green-500/10 text-green-500 border-green-500/30";
    if (strength === "moderate") return "bg-amber-500/10 text-amber-500 border-amber-500/30";
    return "bg-muted text-muted-foreground border-muted";
  };

  const DirectionIcon = direction === "positive" ? TrendingUp : direction === "negative" ? TrendingDown : Minus;

  return (
    <Card className="glass-card">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold">{pair.label}</CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className={cn("gap-1", getStrengthColor())}>
              <DirectionIcon className="h-3 w-3" />
              r = {correlation.toFixed(2)}
            </Badge>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">{interpretation}</p>
      </CardHeader>
      <CardContent>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 10, right: 10, bottom: 20, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
              <XAxis
                dataKey="x"
                type="number"
                name={pair.xLabel}
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                tickFormatter={formatValue}
                label={{
                  value: pair.xLabel,
                  position: "bottom",
                  offset: 0,
                  style: { fontSize: 11, fill: "hsl(var(--muted-foreground))" },
                }}
              />
              <YAxis
                dataKey="y"
                type="number"
                name={pair.yLabel}
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                tickFormatter={formatValue}
                width={50}
              />
              <Tooltip content={<CustomTooltip />} />
              <Scatter
                data={data}
                fill="hsl(var(--primary))"
                fillOpacity={0.6}
                stroke="hsl(var(--primary))"
                strokeWidth={1}
              />
              {/* Trend line */}
              {trendLine && Math.abs(correlation) >= 0.3 && (
                <ReferenceLine
                  segment={[
                    { x: trendLine.start.x, y: trendLine.start.y },
                    { x: trendLine.end.x, y: trendLine.end.y },
                  ]}
                  stroke={direction === "positive" ? "hsl(var(--chart-2))" : "hsl(var(--destructive))"}
                  strokeWidth={2}
                  strokeDasharray="5 5"
                />
              )}
            </ScatterChart>
          </ResponsiveContainer>
        </div>
        <div className="flex items-center justify-between mt-3 text-xs text-muted-foreground">
          <span>{data.length} pontos de dados</span>
          <span>
            {strength === "strong" && "Correlação forte"}
            {strength === "moderate" && "Correlação moderada"}
            {strength === "weak" && "Correlação fraca"}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
