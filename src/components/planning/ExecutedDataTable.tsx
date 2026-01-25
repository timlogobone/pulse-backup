import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight, TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCurrency, formatPercentRaw } from "@/lib/constants";

interface ExecutedDataTableProps {
  executedData: Record<number, {
    revenue?: number;
    orders_approved?: number;
    orders_paid?: number;
    spend?: number;
    sessions?: number;
    sessions_media?: number;
    sessions_organic?: number;
    conv_rate?: number;
    approval_rate?: number;
    avg_ticket?: number;
    roas?: number;
    cps?: number;
    cps_media?: number;
  }>;
  plannedData?: Record<number, {
    revenue?: number;
    orders?: number;
    spend?: number;
    sessions?: number;
    sessions_media?: number;
    sessions_organic?: number;
    cps_media?: number;
  }>;
  title?: string;
  year: number;
  showVariance?: boolean;
}

interface MetricConfig {
  key: string;
  label: string;
  type: "currency" | "percent" | "number" | "multiplier";
  field: string;
  plannedField?: string;
  indent?: number;
}

interface MetricGroup {
  key: string;
  label: string;
  bgColor: string;
  metrics: MetricConfig[];
}

// Metrics matching the ATINGIMENTO section of the spreadsheet with Axioly colors
const METRIC_GROUPS: MetricGroup[] = [
  {
    key: "receita",
    label: "RECEITA",
    bgColor: "bg-blue-600",
    metrics: [
      { key: "revenue", label: "Receita Captada", type: "currency", field: "revenue", plannedField: "revenue" },
      { key: "approval_rate", label: "% Aprovação", type: "percent", field: "approval_rate", indent: 1 },
    ],
  },
  {
    key: "pedidos",
    label: "PEDIDOS",
    bgColor: "bg-violet-600",
    metrics: [
      { key: "orders_approved", label: "Pedidos Captados", type: "number", field: "orders_approved", plannedField: "orders" },
      { key: "orders_paid", label: "Pedidos Faturados", type: "number", field: "orders_paid" },
      { key: "avg_ticket", label: "Ticket Médio", type: "currency", field: "avg_ticket" },
      { key: "conv_rate", label: "Taxa Conversão", type: "percent", field: "conv_rate" },
    ],
  },
  {
    key: "investimentos",
    label: "INVESTIMENTOS",
    bgColor: "bg-amber-600",
    metrics: [
      { key: "spend", label: "Investimento Total", type: "currency", field: "spend", plannedField: "spend" },
    ],
  },
  {
    key: "trafego",
    label: "TRÁFEGO",
    bgColor: "bg-cyan-600",
    metrics: [
      { key: "sessions", label: "Sessões Totais", type: "number", field: "sessions", plannedField: "sessions" },
      { key: "sessions_media", label: "Mídia Paga", type: "number", field: "sessions_media", plannedField: "sessions_media", indent: 1 },
      { key: "sessions_organic", label: "Orgânicas", type: "number", field: "sessions_organic", plannedField: "sessions_organic", indent: 1 },
      { key: "cps_media", label: "CPS Mídia", type: "currency", field: "cps_media", plannedField: "cps_media" },
      { key: "cps", label: "CPS Geral", type: "currency", field: "cps" },
    ],
  },
  {
    key: "eficiencia",
    label: "EFICIÊNCIA",
    bgColor: "bg-emerald-600",
    metrics: [
      { key: "roas", label: "ROAS", type: "multiplier", field: "roas" },
    ],
  },
];

const MONTH_NAMES_SHORT = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

const QUARTERS = [
  { quarter: 1, label: "Q1", months: [1, 2, 3] },
  { quarter: 2, label: "Q2", months: [4, 5, 6] },
  { quarter: 3, label: "Q3", months: [7, 8, 9] },
  { quarter: 4, label: "Q4", months: [10, 11, 12] },
];

function formatValue(value: number | undefined | null, type: string): string {
  if (value === undefined || value === null || isNaN(value)) return "-";
  if (!isFinite(value)) return "-";

  switch (type) {
    case "currency":
      return formatCurrency(value);
    case "percent":
      return formatPercentRaw(value, 1);
    case "multiplier":
      return `${value.toFixed(2)}x`;
    case "number":
      return Math.round(value).toLocaleString("pt-BR");
    default:
      return String(value);
  }
}

// Calculate variance percentage
function calculateVariance(executed: number | undefined, planned: number | undefined): number | null {
  if (!executed || !planned || planned === 0) return null;
  return ((executed - planned) / planned) * 100;
}

// Variance badge component
function VarianceBadge({ variance }: { variance: number | null }) {
  if (variance === null) return null;
  
  const isPositive = variance >= 0;
  const absVariance = Math.abs(variance);
  
  return (
    <span className={cn(
      "inline-flex items-center gap-0.5 text-[10px] font-medium px-1 py-0.5 rounded",
      isPositive 
        ? "text-emerald-400 bg-emerald-500/20" 
        : "text-red-400 bg-red-500/20"
    )}>
      {isPositive ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
      {absVariance.toFixed(1)}%
    </span>
  );
}

export function ExecutedDataTable({
  executedData,
  plannedData,
  title = "Atingimento",
  year,
  showVariance = true,
}: ExecutedDataTableProps) {
  const [expandedQuarters, setExpandedQuarters] = useState<number[]>([1]);

  const toggleQuarter = (q: number) => {
    setExpandedQuarters((prev) =>
      prev.includes(q) ? prev.filter((x) => x !== q) : [...prev, q]
    );
  };

  // Calculate quarterly totals
  const getQuarterValue = (quarter: number, field: string, type: string): number | null => {
    const q = QUARTERS.find((q) => q.quarter === quarter);
    if (!q) return null;

    let sum = 0;
    let count = 0;

    q.months.forEach((m) => {
      const data = executedData[m];
      if (data && data[field as keyof typeof data] !== undefined) {
        const val = data[field as keyof typeof data] as number;
        if (!isNaN(val)) {
          sum += val;
          count++;
        }
      }
    });

    if (count === 0) return null;

    // For rates and multipliers, return average
    if (type === "percent" || type === "multiplier") {
      return sum / count;
    }

    return sum;
  };

  // Calculate planned quarter totals
  const getPlannedQuarterValue = (quarter: number, field: string, type: string): number | null => {
    if (!plannedData) return null;
    const q = QUARTERS.find((q) => q.quarter === quarter);
    if (!q) return null;

    let sum = 0;
    let count = 0;

    q.months.forEach((m) => {
      const data = plannedData[m];
      if (data && data[field as keyof typeof data] !== undefined) {
        const val = data[field as keyof typeof data] as number;
        if (!isNaN(val)) {
          sum += val;
          count++;
        }
      }
    });

    if (count === 0) return null;
    if (type === "percent" || type === "multiplier") {
      return sum / count;
    }
    return sum;
  };

  // Calculate annual totals
  const getAnnualValue = (field: string, type: string): number | null => {
    let sum = 0;
    let count = 0;

    for (let m = 1; m <= 12; m++) {
      const data = executedData[m];
      if (data && data[field as keyof typeof data] !== undefined) {
        const val = data[field as keyof typeof data] as number;
        if (!isNaN(val)) {
          sum += val;
          count++;
        }
      }
    }

    if (count === 0) return null;

    // For rates and multipliers, return average
    if (type === "percent" || type === "multiplier") {
      return sum / count;
    }

    return sum;
  };

  // Calculate annual planned totals
  const getAnnualPlannedValue = (field: string, type: string): number | null => {
    if (!plannedData) return null;
    let sum = 0;
    let count = 0;

    for (let m = 1; m <= 12; m++) {
      const data = plannedData[m];
      if (data && data[field as keyof typeof data] !== undefined) {
        const val = data[field as keyof typeof data] as number;
        if (!isNaN(val)) {
          sum += val;
          count++;
        }
      }
    }

    if (count === 0) return null;
    if (type === "percent" || type === "multiplier") {
      return sum / count;
    }
    return sum;
  };

  // Get average (annual / month count)
  const getAverageValue = (field: string, type: string): number | null => {
    const total = getAnnualValue(field, type);
    if (total === null) return null;

    // For rates and multipliers, already averaged
    if (type === "percent" || type === "multiplier") {
      return total;
    }

    // Count months with data
    let count = 0;
    for (let m = 1; m <= 12; m++) {
      if (executedData[m] && executedData[m][field as keyof typeof executedData[typeof m]] !== undefined) {
        count++;
      }
    }

    return count > 0 ? total / count : null;
  };

  const getIndentClass = (indent?: number) => {
    if (!indent) return "";
    if (indent === 1) return "pl-4";
    if (indent === 2) return "pl-8";
    return "";
  };

  const hasData = Object.keys(executedData).length > 0;

  if (!hasData) {
    return (
      <Card className="glass-card overflow-hidden border-emerald-500/30 bg-emerald-500/5">
        <CardHeader className="py-3 px-4 border-b border-emerald-500/20 bg-emerald-500/10">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            {title} {year}
            <Badge variant="outline" className="bg-emerald-500/20 border-emerald-500/40 text-emerald-400 text-[10px]">
              REAL
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-8 text-center">
          <p className="text-muted-foreground text-sm">
            Nenhum dado de atingimento disponível para {year}.
          </p>
          <p className="text-muted-foreground text-xs mt-2">
            Os dados serão exibidos quando houver registros na aba Diário.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card overflow-hidden border-emerald-500/30 bg-emerald-500/5">
      <CardHeader className="py-3 px-4 border-b border-emerald-500/20 bg-emerald-500/10">
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          {title} {year}
          <Badge variant="outline" className="bg-emerald-500/20 border-emerald-500/40 text-emerald-400 text-[10px]">
            REAL
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-[hsl(160_40%_15%)] hover:bg-[hsl(160_40%_15%)] border-b-0">
                <TableHead className="sticky left-0 bg-[hsl(160_40%_15%)] z-10 min-w-[200px] text-xs font-semibold text-white/90 py-3">
                  Métrica
                </TableHead>
                {QUARTERS.map((q) => (
                  <React.Fragment key={q.quarter}>
                    <TableHead className="text-center min-w-[100px] text-white/90">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleQuarter(q.quarter)}
                        className="font-semibold hover:bg-white/10 text-xs h-8 text-white/90"
                      >
                        {expandedQuarters.includes(q.quarter) ? (
                          <ChevronDown className="h-3.5 w-3.5 mr-1" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 mr-1" />
                        )}
                        {q.label}
                      </Button>
                    </TableHead>
                    {expandedQuarters.includes(q.quarter) &&
                      q.months.map((m) => (
                        <TableHead key={m} className="text-center min-w-[110px] text-xs font-medium text-white/80 py-2">
                          {MONTH_NAMES_SHORT[m - 1]}
                        </TableHead>
                      ))}
                  </React.Fragment>
                ))}
                <TableHead className="text-center min-w-[120px] bg-emerald-600/30 font-semibold text-xs text-white py-2">
                  Total
                </TableHead>
                <TableHead className="text-center min-w-[110px] bg-emerald-600/20 font-medium text-xs text-white/90 py-2">
                  Média
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {METRIC_GROUPS.map((group) => (
                <React.Fragment key={group.key}>
                  {/* Group header with Axioly colors */}
                  <TableRow className={cn("hover:opacity-90 border-b-0", group.bgColor)}>
                    <TableCell
                      colSpan={100}
                      className="font-bold text-[11px] uppercase tracking-wider text-white py-2 px-4"
                    >
                      {group.label}
                    </TableCell>
                  </TableRow>

                  {/* Metrics in group */}
                  {group.metrics.map((metric) => (
                    <TableRow
                      key={metric.key}
                      className="hover:bg-muted/30 border-b border-border/30"
                    >
                      <TableCell className="sticky left-0 z-10 py-2 px-4 bg-card">
                        <div className={cn("flex items-center gap-2", getIndentClass(metric.indent))}>
                          {metric.indent && metric.indent > 0 && (
                            <span className="text-muted-foreground/50">↳</span>
                          )}
                          <span className="text-sm">{metric.label}</span>
                        </div>
                      </TableCell>

                      {/* Quarter columns */}
                      {QUARTERS.map((q) => {
                        const quarterValue = getQuarterValue(q.quarter, metric.field, metric.type);
                        const plannedQuarterValue = metric.plannedField 
                          ? getPlannedQuarterValue(q.quarter, metric.plannedField, metric.type) 
                          : null;
                        const variance = showVariance && metric.plannedField 
                          ? calculateVariance(quarterValue ?? undefined, plannedQuarterValue ?? undefined)
                          : null;

                        return (
                          <React.Fragment key={q.quarter}>
                            <TableCell className="text-center p-2 bg-muted/10">
                              <div className="flex flex-col items-center gap-0.5">
                                <span className="text-sm tabular-nums font-medium">
                                  {formatValue(quarterValue, metric.type)}
                                </span>
                                {variance !== null && <VarianceBadge variance={variance} />}
                              </div>
                            </TableCell>

                            {expandedQuarters.includes(q.quarter) &&
                              q.months.map((m) => {
                                const data = executedData[m];
                                const value = data?.[metric.field as keyof typeof data] as number ?? null;
                                const plannedValue = metric.plannedField && plannedData?.[m]
                                  ? plannedData[m][metric.plannedField as keyof typeof plannedData[typeof m]] as number
                                  : null;
                                const monthVariance = showVariance && metric.plannedField
                                  ? calculateVariance(value ?? undefined, plannedValue ?? undefined)
                                  : null;

                                return (
                                  <TableCell key={m} className="text-center p-2">
                                    <div className="flex flex-col items-center gap-0.5">
                                      <span className="text-sm tabular-nums">
                                        {formatValue(value, metric.type)}
                                      </span>
                                      {monthVariance !== null && <VarianceBadge variance={monthVariance} />}
                                    </div>
                                  </TableCell>
                                );
                              })}
                          </React.Fragment>
                        );
                      })}

                      {/* Total column */}
                      <TableCell className="text-center bg-emerald-500/10 font-semibold p-2">
                        <div className="flex flex-col items-center gap-0.5">
                          <span className="text-sm tabular-nums">
                            {formatValue(getAnnualValue(metric.field, metric.type), metric.type)}
                          </span>
                          {showVariance && metric.plannedField && (
                            <VarianceBadge 
                              variance={calculateVariance(
                                getAnnualValue(metric.field, metric.type) ?? undefined,
                                getAnnualPlannedValue(metric.plannedField, metric.type) ?? undefined
                              )} 
                            />
                          )}
                        </div>
                      </TableCell>

                      {/* Average column */}
                      <TableCell className="text-center bg-emerald-500/5 p-2">
                        <span className="text-sm tabular-nums text-muted-foreground">
                          {formatValue(getAverageValue(metric.field, metric.type), metric.type)}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </React.Fragment>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
