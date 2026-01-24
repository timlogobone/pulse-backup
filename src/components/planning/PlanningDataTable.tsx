import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight } from "lucide-react";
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
}

interface MetricGroup {
  key: string;
  label: string;
  metrics: MetricConfig[];
}

const METRIC_GROUPS: MetricGroup[] = [
  {
    key: "receita",
    label: "RECEITA",
    metrics: [
      { key: "revenue_captured", label: "Receita Captada", type: "currency", isKey: true, calculatedField: "revenue_captured" },
      { key: "revenue_acquisition", label: "↳ Aquisição", type: "currency", isKey: true, calculatedField: "revenue_acquisition" },
      { key: "pct_acquisition", label: "--- % Aquisição", type: "percent", isKey: true, calculatedField: "pct_acquisition" },
      { key: "retention_rate", label: "% Retenção", type: "percent", isDriver: true, driverField: "retention_rate" },
      { key: "revenue_retention", label: "↳ Receita Retenção", type: "currency", isKey: true, calculatedField: "revenue_retention" },
      { key: "revenue_billed", label: "Receita Faturada", type: "currency", isKey: true, calculatedField: "revenue_billed" },
      { key: "approval_rate", label: "% Aprovação", type: "percent", isDriver: true, driverField: "approval_rate" },
    ],
  },
  {
    key: "pedidos",
    label: "PEDIDOS",
    metrics: [
      { key: "orders_captured", label: "Pedidos Captados", type: "number", isKey: true, calculatedField: "orders_captured" },
      { key: "orders_acquisition", label: "↳ Aquisição", type: "number", isKey: true, calculatedField: "orders_acquisition" },
      { key: "orders_retention", label: "↳ Retenção", type: "number", isKey: true, calculatedField: "orders_retention" },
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
    metrics: [
      { key: "spend_media", label: "Investimento Mídia", type: "currency", isDriver: true, driverField: "spend_media" },
    ],
  },
  {
    key: "trafego",
    label: "TRÁFEGO",
    metrics: [
      { key: "sessions_total", label: "Sessões Totais", type: "number", isKey: true, calculatedField: "sessions_total" },
      { key: "sessions_media", label: "↳ Mídia Paga", type: "number", isKey: true, calculatedField: "sessions_media" },
      { key: "sessions_organic", label: "↳ Orgânico", type: "number", isDriver: true, driverField: "sessions_organic" },
      { key: "cps_media", label: "CPS Mídia", type: "currency", isDriver: true, driverField: "cps_media" },
    ],
  },
  {
    key: "eficiencia",
    label: "EFICIÊNCIA",
    metrics: [
      { key: "roas_captured", label: "ROAS Captado", type: "multiplier", isKey: true, calculatedField: "roas_captured" },
      { key: "roas_billed", label: "ROAS Faturado", type: "multiplier", isKey: true, calculatedField: "roas_billed" },
      { key: "pct_media", label: "% em Mídia", type: "percent", isKey: true, calculatedField: "pct_media" },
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
  const [expandedQuarters, setExpandedQuarters] = useState<number[]>([]);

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
      sessions_organic: 0,
    };
    
    let count = 0;
    q.months.forEach((m) => {
      const d = getMonthData(monthDrivers, m);
      if (d.spend_media || d.sessions_organic) {
        qDrivers.retention_rate! += d.retention_rate || 0;
        qDrivers.approval_rate! += d.approval_rate || 0;
        qDrivers.conv_rate! += d.conv_rate || 0;
        qDrivers.ticket! += d.ticket || 0;
        qDrivers.cps_media! += d.cps_media || 0;
        qDrivers.spend_media! += d.spend_media || 0;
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
    sessions_organic: 0,
  };
  
  let monthCount = 0;
  for (let m = 1; m <= 12; m++) {
    const d = getMonthData(monthDrivers, m);
    if (d.spend_media || d.sessions_organic) {
      annualDrivers.retention_rate! += d.retention_rate || 0;
      annualDrivers.approval_rate! += d.approval_rate || 0;
      annualDrivers.conv_rate! += d.conv_rate || 0;
      annualDrivers.ticket! += d.ticket || 0;
      annualDrivers.cps_media! += d.cps_media || 0;
      annualDrivers.spend_media! += d.spend_media || 0;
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

  return (
    <Card className="glass-card overflow-hidden">
      <CardHeader className="py-3 border-b border-border/50">
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30 hover:bg-muted/30">
                <TableHead className="sticky left-0 bg-muted/30 z-10 min-w-[180px] text-xs font-semibold">
                  Métrica
                </TableHead>
                {QUARTERS.map((q) => (
                  <React.Fragment key={q.quarter}>
                    <TableHead className="text-center min-w-[100px]">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleQuarter(q.quarter)}
                        className="font-semibold hover:bg-transparent text-xs h-8"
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
                        <TableHead key={m} className="text-center min-w-[100px] text-xs font-medium">
                          {MONTH_NAMES_SHORT[m - 1]}
                        </TableHead>
                      ))}
                  </React.Fragment>
                ))}
                <TableHead className="text-center min-w-[110px] bg-primary/10 font-semibold text-xs">
                  Total
                </TableHead>
                <TableHead className="text-center min-w-[100px] bg-primary/10 font-medium text-xs">
                  Média
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {METRIC_GROUPS.map((group) => (
                <React.Fragment key={group.key}>
                  {/* Group header */}
                  <TableRow className="bg-secondary/50 hover:bg-secondary/50">
                    <TableCell
                      colSpan={100}
                      className="font-bold text-[11px] uppercase tracking-wider text-foreground/70 py-2"
                    >
                      {group.label}
                    </TableCell>
                  </TableRow>

                  {/* Metrics in group */}
                  {group.metrics.map((metric) => (
                    <TableRow
                      key={metric.key}
                      className={cn(
                        "hover:bg-muted/20",
                        metric.isDriver && "bg-amber-500/5"
                      )}
                    >
                      <TableCell className={cn(
                        "sticky left-0 z-10 py-1.5",
                        metric.isDriver ? "bg-amber-500/5" : "bg-card"
                      )}>
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "text-sm",
                            metric.label.startsWith("↳") && "pl-3 text-foreground/70",
                            metric.label.startsWith("---") && "pl-5 text-foreground/60"
                          )}>
                            {metric.label.replace(/^(↳|---)\s*/, (match) => match === "↳ " ? "↳ " : "")}
                          </span>
                          {metric.isKey && (
                            <Badge
                              variant="outline"
                              className="text-[9px] px-1.5 py-0 h-4 bg-primary/10 border-primary/30 font-medium"
                            >
                              KEY
                            </Badge>
                          )}
                          {metric.isDriver && (
                            <Badge
                              variant="outline"
                              className="text-[9px] px-1.5 py-0 h-4 bg-amber-500/20 border-amber-500/40 text-amber-600 font-medium"
                            >
                              DRIVER
                            </Badge>
                          )}
                        </div>
                      </TableCell>

                      {/* Quarter columns with expandable months */}
                      {QUARTERS.map((q) => (
                        <React.Fragment key={q.quarter}>
                          {/* Quarter summary cell */}
                          <TableCell className="text-center p-1">
                            <span className="text-sm tabular-nums">
                              {formatValue(getQuarterValue(q.quarter, metric), metric.type)}
                            </span>
                          </TableCell>

                          {/* Expanded month cells */}
                          {expandedQuarters.includes(q.quarter) &&
                            q.months.map((m) => {
                              const value = getValue(m, metric, showPlanned ? "planned" : "executed");

                              if (metric.isDriver && isEditable && showPlanned) {
                                return (
                                  <TableCell
                                    key={m}
                                    className="text-center p-0 bg-amber-500/10"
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
                                <TableCell key={m} className="text-center p-1">
                                  <span className="text-sm tabular-nums">
                                    {formatValue(value, metric.type)}
                                  </span>
                                </TableCell>
                              );
                            })}
                        </React.Fragment>
                      ))}

                      {/* Total column */}
                      <TableCell className="text-center bg-primary/5 font-semibold p-1">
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
                      <TableCell className="text-center bg-primary/5 p-1">
                        <span className="text-sm tabular-nums text-foreground/70">
                          {formatValue(
                            (metric.calculatedField
                              ? annualMetrics[metric.calculatedField]
                              : metric.driverField
                              ? annualDrivers[metric.driverField] as number
                              : 0) / (monthCount || 12),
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
    </Card>
  );
}