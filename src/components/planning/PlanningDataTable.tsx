import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight, Minus } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { formatCurrency, formatPercentRaw } from "@/lib/constants";
import { EditableDriverCell } from "./EditableDriverCell";
import { MonthDriver, CalculatedMetrics, calculateMetricsFromDrivers } from "@/hooks/useMonthDrivers";

interface PlanningDataTableProps {
  monthDrivers: MonthDriver[];
  onUpdateDriver: (month: number, field: keyof MonthDriver, value: number) => void;
  executedData?: Record<number, CalculatedMetrics & Partial<MonthDriver>>;
  viewMode: "planned" | "executed" | "compare";
  title?: string;
  isEditable?: boolean;
}

interface MetricConfig {
  key: string;
  label: string;
  type: "currency" | "percent" | "number" | "multiplier";
  isKey?: boolean;
  isDriver?: boolean;
  driverField?: keyof MonthDriver;
  calculatedField?: keyof CalculatedMetrics;
  indent?: number;
}

interface MetricGroup {
  key: string;
  label: string;
  bgColor: string;
  metrics: MetricConfig[];
}

// Updated metric groups matching the spreadsheet structure with Axioly colors
const METRIC_GROUPS: MetricGroup[] = [
  {
    key: "receita",
    label: "RECEITA",
    bgColor: "bg-blue-600",
    metrics: [
      { key: "revenue_captured", label: "Receita Captada", type: "currency", isKey: true, calculatedField: "revenue_captured" },
      { key: "revenue_acquisition", label: "Aquisição", type: "currency", isKey: true, calculatedField: "revenue_acquisition", indent: 1 },
      { key: "pct_acquisition", label: "% Aquisição", type: "percent", isKey: true, calculatedField: "pct_acquisition", indent: 2 },
      { key: "retention_rate", label: "% Retenção", type: "percent", isDriver: true, driverField: "retention_rate", indent: 2 },
      { key: "revenue_retention", label: "Receita Retenção", type: "currency", isKey: true, calculatedField: "revenue_retention", indent: 1 },
      { key: "revenue_billed", label: "Receita Faturada", type: "currency", isKey: true, calculatedField: "revenue_billed" },
      { key: "approval_rate", label: "% Aprovação", type: "percent", isDriver: true, driverField: "approval_rate", indent: 1 },
    ],
  },
  {
    key: "pedidos",
    label: "PEDIDOS",
    bgColor: "bg-violet-600",
    metrics: [
      { key: "orders_captured", label: "Pedidos Captados", type: "number", isKey: true, calculatedField: "orders_captured" },
      { key: "orders_acquisition", label: "Aquisição", type: "number", isKey: true, calculatedField: "orders_acquisition", indent: 1 },
      { key: "orders_retention", label: "Retenção", type: "number", isKey: true, calculatedField: "orders_retention", indent: 1 },
      { key: "orders_billed", label: "Pedidos Faturados", type: "number", isKey: true, calculatedField: "orders_billed" },
      { key: "ticket", label: "Ticket Médio", type: "currency", isDriver: true, driverField: "ticket" },
      { key: "conv_rate", label: "Taxa Conversão", type: "percent", isDriver: true, driverField: "conv_rate" },
      { key: "cpa", label: "CPA", type: "currency", isKey: true, calculatedField: "cpa" },
      { key: "cac", label: "CAC", type: "currency", isKey: true, calculatedField: "cac" },
    ],
  },
  {
    key: "investimentos",
    label: "INVESTIMENTOS",
    bgColor: "bg-amber-600",
    metrics: [
      { key: "spend_total", label: "Investimento Total", type: "currency", isKey: true, calculatedField: "spend_total" },
      { key: "spend_media", label: "Mídia Paga (Google/Meta)", type: "currency", isDriver: true, driverField: "spend_media", indent: 1 },
      { key: "spend_grupos", label: "Grupos VIP / Email", type: "currency", isDriver: true, driverField: "spend_grupos", indent: 1 },
      { key: "spend_impulso", label: "Impulsionamentos", type: "currency", isDriver: true, driverField: "spend_impulso", indent: 1 },
    ],
  },
  {
    key: "trafego",
    label: "TRÁFEGO",
    bgColor: "bg-cyan-600",
    metrics: [
      { key: "sessions_total", label: "Sessões Totais", type: "number", isKey: true, calculatedField: "sessions_total" },
      { key: "sessions_media", label: "Mídia Paga", type: "number", isKey: true, calculatedField: "sessions_media", indent: 1 },
      { key: "sessions_organic", label: "Orgânicas", type: "number", isDriver: true, driverField: "sessions_organic", indent: 1 },
      { key: "cps_media", label: "CPS Mídia", type: "currency", isDriver: true, driverField: "cps_media" },
      { key: "cps_total", label: "CPS Geral", type: "currency", isKey: true, calculatedField: "cps_total" },
    ],
  },
  {
    key: "eficiencia",
    label: "EFICIÊNCIA",
    bgColor: "bg-emerald-600",
    metrics: [
      { key: "roas_captured", label: "ROAS Captado", type: "multiplier", isKey: true, calculatedField: "roas_captured" },
      { key: "roas_billed", label: "ROAS Faturado", type: "multiplier", isKey: true, calculatedField: "roas_billed" },
      { key: "pct_media", label: "% em Mídia", type: "percent", isKey: true, calculatedField: "pct_media" },
    ],
  },
];

const MONTH_NAMES_SHORT = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

const QUARTERS = [
  { quarter: 1, label: "Q1", months: [1, 2, 3], color: "bg-emerald-600", colorCollapsed: "bg-emerald-700/60" },
  { quarter: 2, label: "Q2", months: [4, 5, 6], color: "bg-blue-600", colorCollapsed: "bg-blue-700/60" },
  { quarter: 3, label: "Q3", months: [7, 8, 9], color: "bg-violet-600", colorCollapsed: "bg-violet-700/60" },
  { quarter: 4, label: "Q4", months: [10, 11, 12], color: "bg-amber-600", colorCollapsed: "bg-amber-700/60" },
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

function getMonthData(monthDrivers: MonthDriver[], month: number): MonthDriver {
  return monthDrivers.find((d) => d.month === month) || {
    account_id: "",
    year: 0,
    month,
    retention_rate: null,
    approval_rate: null,
    conv_rate: null,
    ticket: null,
    cps_media: null,
    spend_media: null,
    spend_grupos: null,
    spend_impulso: null,
    sessions_organic: null,
  };
}

export function PlanningDataTable({
  monthDrivers,
  onUpdateDriver,
  executedData,
  viewMode,
  title = "Planejamento",
  isEditable = true,
}: PlanningDataTableProps) {
  const [expandedQuarters, setExpandedQuarters] = useState<number[]>([1]); // Start with Q1 expanded
  const [isExpanded, setIsExpanded] = useState(true);

  const toggleQuarter = (q: number) => {
    setExpandedQuarters((prev) =>
      prev.includes(q) ? prev.filter((x) => x !== q) : [...prev, q]
    );
  };

  // Calculate metrics for each month
  const monthMetrics: Record<number, CalculatedMetrics> = {};
  for (let m = 1; m <= 12; m++) {
    const driver = getMonthData(monthDrivers, m);
    monthMetrics[m] = calculateMetricsFromDrivers(driver);
  }

  // Calculate quarterly totals
  const quarterlyMetrics: Record<number, { drivers: Partial<MonthDriver>; calculated: CalculatedMetrics }> = {};
  QUARTERS.forEach((q) => {
    const qDrivers: Partial<MonthDriver> = {
      retention_rate: 0,
      approval_rate: 0,
      conv_rate: 0,
      ticket: 0,
      cps_media: 0,
      spend_media: 0,
      spend_grupos: 0,
      spend_impulso: 0,
      sessions_organic: 0,
    };
    
    let count = 0;
    q.months.forEach((m) => {
      const d = getMonthData(monthDrivers, m);
      if (d.spend_media || d.sessions_organic || d.spend_grupos || d.spend_impulso) {
        qDrivers.retention_rate! += d.retention_rate || 0;
        qDrivers.approval_rate! += d.approval_rate || 0;
        qDrivers.conv_rate! += d.conv_rate || 0;
        qDrivers.ticket! += d.ticket || 0;
        qDrivers.cps_media! += d.cps_media || 0;
        qDrivers.spend_media! += d.spend_media || 0;
        qDrivers.spend_grupos! += d.spend_grupos || 0;
        qDrivers.spend_impulso! += d.spend_impulso || 0;
        qDrivers.sessions_organic! += d.sessions_organic || 0;
        count++;
      }
    });

    // Average for rates, sum for absolutes
    if (count > 0) {
      qDrivers.retention_rate! /= count;
      qDrivers.approval_rate! /= count;
      qDrivers.conv_rate! /= count;
      qDrivers.ticket! /= count;
      qDrivers.cps_media! /= count;
    }

    quarterlyMetrics[q.quarter] = {
      drivers: qDrivers,
      calculated: calculateMetricsFromDrivers(qDrivers),
    };
  });

  // Calculate annual totals
  const annualDrivers: Partial<MonthDriver> = {
    retention_rate: 0,
    approval_rate: 0,
    conv_rate: 0,
    ticket: 0,
    cps_media: 0,
    spend_media: 0,
    spend_grupos: 0,
    spend_impulso: 0,
    sessions_organic: 0,
  };
  
  let monthCount = 0;
  for (let m = 1; m <= 12; m++) {
    const d = getMonthData(monthDrivers, m);
    if (d.spend_media || d.sessions_organic || d.spend_grupos || d.spend_impulso) {
      annualDrivers.retention_rate! += d.retention_rate || 0;
      annualDrivers.approval_rate! += d.approval_rate || 0;
      annualDrivers.conv_rate! += d.conv_rate || 0;
      annualDrivers.ticket! += d.ticket || 0;
      annualDrivers.cps_media! += d.cps_media || 0;
      annualDrivers.spend_media! += d.spend_media || 0;
      annualDrivers.spend_grupos! += d.spend_grupos || 0;
      annualDrivers.spend_impulso! += d.spend_impulso || 0;
      annualDrivers.sessions_organic! += d.sessions_organic || 0;
      monthCount++;
    }
  }

  if (monthCount > 0) {
    annualDrivers.retention_rate! /= monthCount;
    annualDrivers.approval_rate! /= monthCount;
    annualDrivers.conv_rate! /= monthCount;
    annualDrivers.ticket! /= monthCount;
    annualDrivers.cps_media! /= monthCount;
  }

  const annualMetrics = calculateMetricsFromDrivers(annualDrivers);

  const getValue = (
    month: number,
    metric: MetricConfig,
    source: "planned" | "executed"
  ): number | null => {
    if (source === "executed" && executedData?.[month]) {
      const data = executedData[month];
      if (metric.driverField) return data[metric.driverField] as number ?? null;
      if (metric.calculatedField) return data[metric.calculatedField] ?? null;
    }

    const driver = getMonthData(monthDrivers, month);
    const calculated = monthMetrics[month];

    if (metric.driverField) return driver[metric.driverField] as number ?? null;
    if (metric.calculatedField) return calculated[metric.calculatedField] ?? null;
    return null;
  };

  const getQuarterValue = (quarter: number, metric: MetricConfig): number | null => {
    const qData = quarterlyMetrics[quarter];
    if (!qData) return null;

    if (metric.driverField) return qData.drivers[metric.driverField] as number ?? null;
    if (metric.calculatedField) return qData.calculated[metric.calculatedField] ?? null;
    return null;
  };

  const showPlanned = viewMode === "planned" || viewMode === "compare";

  // Calculate indentation based on metric indent level
  const getIndentClass = (indent?: number) => {
    if (!indent) return "";
    if (indent === 1) return "pl-4";
    if (indent === 2) return "pl-8";
    return "";
  };

  return (
    <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
      <Card className="glass-card overflow-hidden border-primary/30 bg-primary/5">
        <CollapsibleTrigger asChild>
          <CardHeader className="py-3 px-4 border-b border-primary/20 bg-primary/10 cursor-pointer hover:bg-primary/15 transition-colors">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Button variant="ghost" size="sm" className="h-6 w-6 p-0 hover:bg-transparent">
                {isExpanded ? (
                  <Minus className="h-4 w-4 text-primary" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-primary" />
                )}
              </Button>
              {title}
              <Badge variant="outline" className="bg-primary/20 border-primary/40 text-primary text-[10px]">
                META
              </Badge>
            </CardTitle>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              {/* Row 1: Quarter bars */}
              <TableRow className="bg-[hsl(215_50%_18%)] hover:bg-[hsl(215_50%_18%)] border-b-0">
                <TableHead
                  rowSpan={2}
                  className="sticky left-0 bg-[hsl(215_50%_18%)] z-10 min-w-[200px] text-xs font-semibold text-white/90 py-3"
                >
                  Métrica
                </TableHead>
                {QUARTERS.map((q) => {
                  const isExpanded = expandedQuarters.includes(q.quarter);
                  return (
                    <TableHead
                      key={q.quarter}
                      colSpan={isExpanded ? 3 : 1}
                      rowSpan={isExpanded ? 1 : 2}
                      className={cn(
                        "text-center p-0 border-l border-white/10",
                        isExpanded ? q.color : q.colorCollapsed
                      )}
                    >
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleQuarter(q.quarter)}
                        className="font-semibold hover:bg-white/10 text-xs h-7 text-white w-full rounded-none"
                      >
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5 mr-1" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 mr-1" />
                        )}
                        {q.label}
                        {isExpanded && (
                          <span className="ml-1 text-[10px] opacity-70">(ativo)</span>
                        )}
                      </Button>
                    </TableHead>
                  );
                })}
                <TableHead rowSpan={2} className="text-center min-w-[120px] bg-primary/30 font-semibold text-xs text-white py-2">
                  Total
                </TableHead>
                <TableHead rowSpan={2} className="text-center min-w-[110px] bg-primary/20 font-medium text-xs text-white/90 py-2">
                  Média
                </TableHead>
              </TableRow>
              {/* Row 2: Month names (only for expanded quarters) */}
              <TableRow className="bg-[hsl(215_50%_22%)] hover:bg-[hsl(215_50%_22%)] border-b-0">
                {QUARTERS.map((q) => {
                  if (!expandedQuarters.includes(q.quarter)) return null;
                  return q.months.map((m) => (
                    <TableHead
                      key={m}
                      className="text-center min-w-[110px] text-xs font-medium text-white/80 py-1.5 border-l border-white/5"
                    >
                      {MONTH_NAMES_SHORT[m - 1]}
                    </TableHead>
                  ));
                })}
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
                      className={cn(
                        "hover:bg-muted/30 border-b border-border/30",
                        metric.isDriver && "bg-amber-500/8 hover:bg-amber-500/15"
                      )}
                    >
                      {/* Metric label cell */}
                      <TableCell className={cn(
                        "sticky left-0 z-10 py-2 px-4",
                        metric.isDriver ? "bg-amber-500/10" : "bg-card"
                      )}>
                        <div className={cn("flex items-center gap-2", getIndentClass(metric.indent))}>
                          {metric.indent && metric.indent > 0 && (
                            <span className="text-muted-foreground/50">↳</span>
                          )}
                          <span className={cn(
                            "text-sm",
                            metric.indent && metric.indent > 0 && "text-foreground/80"
                          )}>
                            {metric.label}
                          </span>
                          {metric.isKey && (
                            <Badge
                              variant="outline"
                              className="text-[9px] px-1.5 py-0 h-4 bg-primary/15 border-primary/40 text-primary font-semibold"
                            >
                              KEY
                            </Badge>
                          )}
                          {metric.isDriver && (
                            <Badge
                              variant="outline"
                              className="text-[9px] px-1.5 py-0 h-4 bg-amber-500/25 border-amber-500/50 text-amber-500 font-semibold"
                            >
                              DRIVER
                            </Badge>
                          )}
                        </div>
                      </TableCell>

                      {/* Quarter columns with expandable months */}
                      {QUARTERS.map((q) => (
                        <React.Fragment key={q.quarter}>
                          {/* Quarter summary cell - only when collapsed */}
                          {!expandedQuarters.includes(q.quarter) && (
                            <TableCell className="text-center p-2 bg-muted/10">
                              <span className="text-sm tabular-nums font-medium">
                                {formatValue(getQuarterValue(q.quarter, metric), metric.type)}
                              </span>
                            </TableCell>
                          )}

                          {/* Expanded month cells */}
                          {expandedQuarters.includes(q.quarter) &&
                            q.months.map((m) => {
                              const value = getValue(m, metric, "planned");

                              if (metric.isDriver && isEditable) {
                                return (
                                  <TableCell
                                    key={m}
                                    className="text-center p-1 bg-amber-500/10"
                                  >
                                    <EditableDriverCell
                                      value={value}
                                      type={metric.type === "multiplier" ? "number" : metric.type}
                                      onChange={(val) =>
                                        metric.driverField &&
                                        onUpdateDriver(m, metric.driverField, val)
                                      }
                                    />
                                  </TableCell>
                                );
                              }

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
                      <TableCell className="text-center bg-primary/10 font-semibold p-2">
                        <span className="text-sm tabular-nums">
                          {metric.type === "percent" || metric.type === "multiplier"
                            ? formatValue(
                                metric.driverField
                                  ? annualDrivers[metric.driverField] as number
                                  : metric.calculatedField
                                  ? annualMetrics[metric.calculatedField]
                                  : null,
                                metric.type
                              )
                            : formatValue(
                                metric.calculatedField
                                  ? annualMetrics[metric.calculatedField]
                                  : metric.driverField
                                  ? annualDrivers[metric.driverField] as number
                                  : null,
                                metric.type
                              )}
                        </span>
                      </TableCell>

                      {/* Average column */}
                      <TableCell className="text-center bg-primary/5 p-2">
                        <span className="text-sm tabular-nums text-muted-foreground">
                          {formatValue(
                            (() => {
                              if (metric.driverField) {
                                return annualDrivers[metric.driverField] as number ?? null;
                              }
                              if (metric.calculatedField) {
                                const total = annualMetrics[metric.calculatedField];
                                // For sums (revenue, orders, spend, sessions), divide by month count
                                if (["currency", "number"].includes(metric.type) && monthCount > 0) {
                                  return total / monthCount;
                                }
                                return total;
                              }
                              return null;
                            })(),
                            metric.type
                          )}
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
      </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
