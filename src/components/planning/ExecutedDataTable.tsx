import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCurrency, formatPercentRaw } from "@/lib/constants";

interface ExecutedDataTableProps {
  executedData: Record<number, {
    revenue?: number;
    orders_approved?: number;
    orders_paid?: number;
    spend?: number;
    sessions?: number;
    conv_rate?: number;
    approval_rate?: number;
    avg_ticket?: number;
    roas?: number;
    cps?: number;
  }>;
  title?: string;
  year: number;
}

interface MetricConfig {
  key: string;
  label: string;
  type: "currency" | "percent" | "number" | "multiplier";
  field: string;
  indent?: number;
}

interface MetricGroup {
  key: string;
  label: string;
  metrics: MetricConfig[];
}

// Metrics matching the ATINGIMENTO section of the spreadsheet
const METRIC_GROUPS: MetricGroup[] = [
  {
    key: "receita",
    label: "RECEITA",
    metrics: [
      { key: "revenue", label: "Receita Captada", type: "currency", field: "revenue" },
      { key: "approval_rate", label: "% Aprovação", type: "percent", field: "approval_rate", indent: 1 },
    ],
  },
  {
    key: "pedidos",
    label: "PEDIDOS",
    metrics: [
      { key: "orders_approved", label: "Pedidos Captados", type: "number", field: "orders_approved" },
      { key: "orders_paid", label: "Pedidos Faturados", type: "number", field: "orders_paid" },
      { key: "avg_ticket", label: "Ticket Médio", type: "currency", field: "avg_ticket" },
      { key: "conv_rate", label: "Taxa Conversão", type: "percent", field: "conv_rate" },
    ],
  },
  {
    key: "investimentos",
    label: "INVESTIMENTOS",
    metrics: [
      { key: "spend", label: "Investimento Total", type: "currency", field: "spend" },
    ],
  },
  {
    key: "trafego",
    label: "TRÁFEGO",
    metrics: [
      { key: "sessions", label: "Sessões", type: "number", field: "sessions" },
      { key: "cps", label: "CPS", type: "currency", field: "cps" },
    ],
  },
  {
    key: "eficiencia",
    label: "EFICIÊNCIA",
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

export function ExecutedDataTable({
  executedData,
  title = "Atingimento",
  year,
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
      <Card className="glass-card overflow-hidden border-border/50">
        <CardHeader className="py-3 px-4 border-b border-border/50 bg-[hsl(var(--card))]">
          <CardTitle className="text-base font-semibold">{title} {year}</CardTitle>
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
    <Card className="glass-card overflow-hidden border-green-500/30 bg-green-500/5">
      <CardHeader className="py-3 px-4 border-b border-green-500/20 bg-green-500/10">
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          {title} {year}
          <Badge variant="outline" className="bg-green-500/20 border-green-500/40 text-green-500 text-[10px]">
            REAL
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-[hsl(150_50%_18%)] hover:bg-[hsl(150_50%_18%)] border-b-0">
                <TableHead className="sticky left-0 bg-[hsl(150_50%_18%)] z-10 min-w-[200px] text-xs font-semibold text-white/90 py-3">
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
                <TableHead className="text-center min-w-[120px] bg-green-500/20 font-semibold text-xs text-white py-2">
                  Total
                </TableHead>
                <TableHead className="text-center min-w-[110px] bg-green-500/20 font-medium text-xs text-white/90 py-2">
                  Média
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {METRIC_GROUPS.map((group) => (
                <React.Fragment key={group.key}>
                  {/* Group header */}
                  <TableRow className="bg-[hsl(150_50%_23%)] hover:bg-[hsl(150_50%_23%)] border-b-0">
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
                      {QUARTERS.map((q) => (
                        <React.Fragment key={q.quarter}>
                          <TableCell className="text-center p-2 bg-muted/10">
                            <span className="text-sm tabular-nums font-medium">
                              {formatValue(getQuarterValue(q.quarter, metric.field, metric.type), metric.type)}
                            </span>
                          </TableCell>

                          {expandedQuarters.includes(q.quarter) &&
                            q.months.map((m) => {
                              const data = executedData[m];
                              const value = data?.[metric.field as keyof typeof data] as number ?? null;

                              return (
                                <TableCell key={m} className="text-center p-2">
                                  <span className="text-sm tabular-nums">
                                    {formatValue(value, metric.type)}
                                  </span>
                                </TableCell>
                              );
                            })}
                        </React.Fragment>
                      ))}

                      {/* Total column */}
                      <TableCell className="text-center bg-green-500/10 font-semibold p-2">
                        <span className="text-sm tabular-nums">
                          {formatValue(getAnnualValue(metric.field, metric.type), metric.type)}
                        </span>
                      </TableCell>

                      {/* Average column */}
                      <TableCell className="text-center bg-green-500/5 p-2">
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
