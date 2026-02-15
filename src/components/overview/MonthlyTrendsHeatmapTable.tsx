import React, { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MonthlyTrendData } from "@/hooks/useMonthlyTrends";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";

interface MonthlyTrendsHeatmapTableProps {
  data: MonthlyTrendData[];
}

interface MetricConfig {
  label: string;
  key: keyof MonthlyTrendData;
  format: (v: number) => string;
  invertColor: boolean; // true = lower is better (costs)
}

const fmtCurrency = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });

const fmtNumber = (v: number) =>
  v.toLocaleString("pt-BR", { maximumFractionDigits: 0 });

const fmtPercent = (v: number) => `${v.toFixed(2)}%`;

const fmtDecimal = (v: number) =>
  v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const METRICS: MetricConfig[] = [
  { label: "Faturamento", key: "revenue", format: fmtCurrency, invertColor: false },
  { label: "Sessões", key: "sessions", format: fmtNumber, invertColor: false },
  { label: "Pedidos", key: "orders", format: fmtNumber, invertColor: false },
  { label: "ROAS", key: "roas", format: fmtDecimal, invertColor: false },
  { label: "Ticket Médio", key: "ticket", format: fmtCurrency, invertColor: false },
  { label: "Conv. Rate", key: "convRate", format: fmtPercent, invertColor: false },
  { label: "CPS", key: "cps", format: fmtCurrency, invertColor: true },
  { label: "CPA", key: "cpa", format: fmtCurrency, invertColor: true },
  { label: "CAC", key: "cac", format: fmtCurrency, invertColor: true },
  { label: "Investimento", key: "spend", format: fmtCurrency, invertColor: true },
];

/**
 * Normalize values 0-1 and return a heatmap background color.
 * Green = best, Red = worst. Inverted for cost metrics.
 */
function getHeatmapColor(value: number, min: number, max: number, invertColor: boolean): string {
  if (max === min || value === 0) return "transparent";

  let normalized = (value - min) / (max - min); // 0 = worst, 1 = best for "higher is better"
  if (invertColor) normalized = 1 - normalized; // invert for cost metrics

  // Green (good) -> Yellow (mid) -> Red (bad)
  if (normalized >= 0.5) {
    // Green zone: 0.5-1.0 → interpolate from yellow to green
    const t = (normalized - 0.5) * 2; // 0..1
    const h = 60 + t * 60; // 60 (yellow) -> 120 (green)
    return `hsla(${h}, 70%, 45%, 0.15)`;
  } else {
    // Red zone: 0.0-0.5 → interpolate from red to yellow
    const t = normalized * 2; // 0..1
    const h = t * 60; // 0 (red) -> 60 (yellow)
    return `hsla(${h}, 70%, 45%, 0.15)`;
  }
}

function getTextColor(value: number, min: number, max: number, invertColor: boolean): string {
  if (max === min || value === 0) return "hsl(var(--muted-foreground))";

  let normalized = (value - min) / (max - min);
  if (invertColor) normalized = 1 - normalized;

  if (normalized >= 0.7) return "hsl(120, 50%, 35%)";
  if (normalized <= 0.3) return "hsl(0, 50%, 45%)";
  return "hsl(var(--foreground))";
}

export function MonthlyTrendsHeatmapTable({ data }: MonthlyTrendsHeatmapTableProps) {
  const [open, setOpen] = useState(false);

  // Pre-compute min/max for each metric
  const ranges = useMemo(() => {
    const result: Record<string, { min: number; max: number }> = {};
    METRICS.forEach(({ key }) => {
      const values = data.map((d) => Number(d[key]) || 0).filter((v) => v > 0);
      result[key] = {
        min: values.length > 0 ? Math.min(...values) : 0,
        max: values.length > 0 ? Math.max(...values) : 0,
      };
    });
    return result;
  }, [data]);

  if (!data || data.length === 0) return null;

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card className="bg-card/50">
        <CollapsibleTrigger asChild>
          <CardHeader className="pb-2 cursor-pointer hover:bg-muted/30 transition-colors">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Resumo Consolidado — 12 Meses</CardTitle>
              <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
            </div>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="p-0 pb-2">
        <ScrollArea className="w-full">
          <div className="min-w-[900px]">
            <TooltipProvider delayDuration={100}>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border/50">
                    <th className="text-left font-medium text-muted-foreground px-3 py-2 sticky left-0 bg-card/95 backdrop-blur-sm z-10 min-w-[110px]">
                      Métrica
                    </th>
                    {data.map((d) => (
                      <th
                        key={d.month}
                        className="text-center font-medium text-muted-foreground px-1.5 py-2 min-w-[72px]"
                      >
                        {d.month}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {METRICS.map(({ label, key, format, invertColor }) => {
                    const { min, max } = ranges[key] || { min: 0, max: 0 };
                    return (
                      <tr key={key} className="border-b border-border/30 last:border-0">
                        <td className="font-medium text-foreground/80 px-3 py-1.5 sticky left-0 bg-card/95 backdrop-blur-sm z-10 whitespace-nowrap">
                          {label}
                        </td>
                        {data.map((d) => {
                          const val = Number(d[key]) || 0;
                          const bg = getHeatmapColor(val, min, max, invertColor);
                          const textColor = getTextColor(val, min, max, invertColor);
                          return (
                            <td key={d.month} className="text-center px-1 py-1.5">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span
                                    className="inline-block rounded px-1.5 py-0.5 tabular-nums font-medium cursor-default transition-colors"
                                    style={{ backgroundColor: bg, color: textColor }}
                                  >
                                    {val === 0 ? "—" : formatCompact(val, key)}
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="text-xs">
                                  <span className="font-medium">{label}:</span> {format(val)}
                                </TooltipContent>
                              </Tooltip>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </TooltipProvider>
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}

/** Compact display for table cells */
function formatCompact(value: number, key: keyof MonthlyTrendData): string {
  if (key === "sessions" || key === "orders" || key === "newCustomers") {
    if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
    return value.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
  }
  if (key === "convRate") return `${value.toFixed(2)}%`;
  if (key === "roas") return value.toFixed(2);
  // Currency values
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return value.toFixed(2);
}
