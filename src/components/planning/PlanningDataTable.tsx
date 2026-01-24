import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight, TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { PlanningRow, QuarterlyData, PlanDrivers } from "@/hooks/usePlanningData";
import { formatCurrency, formatPercent } from "@/lib/constants";

interface PlanningDataTableProps {
  planningRows: PlanningRow[];
  quarterlyData: QuarterlyData[];
  drivers: PlanDrivers | null;
  totals: {
    planned: { revenue: number; spend: number; orders: number; sessions: number; roas: number };
    executed: { revenue: number; spend: number; orders: number; sessions: number; roas: number };
  };
  viewMode: "planned" | "executed" | "compare";
  groupBy: "quarter" | "month";
}

interface MetricGroup {
  key: string;
  label: string;
  metrics: {
    key: string;
    label: string;
    type: "currency" | "percent" | "number" | "multiplier";
    isKey?: boolean;
    isDriver?: boolean;
    plannedField: string;
    executedField: string;
  }[];
}

const METRIC_GROUPS: MetricGroup[] = [
  {
    key: "receita",
    label: "RECEITA",
    metrics: [
      { key: "revenue", label: "Receita Captada", type: "currency", isKey: true, plannedField: "revenue", executedField: "revenue" },
      { key: "retention", label: "% Retenção", type: "percent", isDriver: true, plannedField: "retentionRate", executedField: "retentionRate" },
      { key: "approval", label: "% Aprovação", type: "percent", isDriver: true, plannedField: "approvalRate", executedField: "approvalRate" },
    ],
  },
  {
    key: "pedidos",
    label: "PEDIDOS",
    metrics: [
      { key: "orders", label: "Pedidos Captados", type: "number", isKey: true, plannedField: "orders", executedField: "orders" },
      { key: "ticket", label: "Ticket Médio", type: "currency", isDriver: true, plannedField: "ticket", executedField: "ticket" },
      { key: "convRate", label: "Taxa Conversão", type: "percent", isDriver: true, plannedField: "convRate", executedField: "convRate" },
    ],
  },
  {
    key: "investimentos",
    label: "INVESTIMENTOS",
    metrics: [
      { key: "spend", label: "Investimento Total", type: "currency", isKey: true, plannedField: "spend", executedField: "spend" },
      { key: "cps", label: "CPS Mídia", type: "currency", isDriver: true, plannedField: "cps", executedField: "cps" },
    ],
  },
  {
    key: "trafego",
    label: "TRÁFEGO",
    metrics: [
      { key: "sessions", label: "Sessões Totais", type: "number", isKey: true, plannedField: "sessions", executedField: "sessions" },
    ],
  },
  {
    key: "eficiencia",
    label: "EFICIÊNCIA",
    metrics: [
      { key: "roas", label: "ROAS Captado", type: "multiplier", isKey: true, plannedField: "roas", executedField: "roas" },
    ],
  },
];

function formatValue(value: number | undefined, type: string): string {
  if (value === undefined || value === null || isNaN(value)) return "-";
  
  switch (type) {
    case "currency":
      return formatCurrency(value);
    case "percent":
      return formatPercent(value, 1);
    case "multiplier":
      return `${value.toFixed(2)}x`;
    case "number":
      return value.toLocaleString("pt-BR");
    default:
      return String(value);
  }
}

function getMetricValue(
  row: PlanningRow,
  field: string,
  source: "planned" | "executed"
): number {
  const data = source === "planned" ? row.planned : row.executed;
  
  const fieldMap: Record<string, keyof typeof data> = {
    revenue: "revenue",
    spend: "spend",
    orders: "orders",
    sessions: "sessions",
    roas: "roas",
    convRate: "convRate",
    approvalRate: "approvalRate",
    ticket: "ticket",
    cps: "cps",
    retentionRate: "convRate", // placeholder
  };

  return (data as any)[fieldMap[field] || field] || 0;
}

function getQuarterlyValue(
  quarter: QuarterlyData,
  field: string,
  source: "planned" | "executed"
): number {
  const data = source === "planned" ? quarter.planned : quarter.executed;
  return (data as any)[field] || 0;
}

export function PlanningDataTable({
  planningRows,
  quarterlyData,
  drivers,
  totals,
  viewMode,
  groupBy,
}: PlanningDataTableProps) {
  const [expandedQuarters, setExpandedQuarters] = useState<number[]>([1]);

  const toggleQuarter = (q: number) => {
    setExpandedQuarters((prev) =>
      prev.includes(q) ? prev.filter((x) => x !== q) : [...prev, q]
    );
  };

  const showPlanned = viewMode === "planned" || viewMode === "compare";
  const showExecuted = viewMode === "executed" || viewMode === "compare";

  return (
    <Card className="glass-card overflow-hidden">
      <CardHeader className="py-4 border-b border-border/50">
        <CardTitle className="text-lg">Detalhamento por {groupBy === "quarter" ? "Trimestre" : "Mês"}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead className="sticky left-0 bg-muted/30 z-10 min-w-[200px]">Métrica</TableHead>
                {groupBy === "quarter" ? (
                  <>
                    {quarterlyData.map((q) => (
                      <TableHead key={q.label} className="text-center min-w-[120px]">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleQuarter(q.quarter)}
                          className="font-semibold"
                        >
                          {expandedQuarters.includes(q.quarter) ? (
                            <ChevronDown className="h-4 w-4 mr-1" />
                          ) : (
                            <ChevronRight className="h-4 w-4 mr-1" />
                          )}
                          {q.label}
                        </Button>
                      </TableHead>
                    ))}
                  </>
                ) : (
                  planningRows.map((row) => (
                    <TableHead key={row.month} className="text-center min-w-[100px]">
                      {row.monthName.substring(0, 3)}
                    </TableHead>
                  ))
                )}
                <TableHead className="text-center min-w-[120px] bg-primary/10">Total</TableHead>
                <TableHead className="text-center min-w-[100px] bg-primary/10">Média</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {METRIC_GROUPS.map((group) => (
                <React.Fragment key={group.key}>
                  {/* Group header */}
                  <TableRow className="bg-secondary/30">
                    <TableCell colSpan={100} className="font-bold text-xs uppercase tracking-wider text-muted-foreground py-2">
                      {group.label}
                    </TableCell>
                  </TableRow>
                  
                  {/* Metrics in group */}
                  {group.metrics.map((metric) => (
                    <TableRow key={metric.key} className="hover:bg-muted/20">
                      <TableCell className="sticky left-0 bg-card z-10">
                        <div className="flex items-center gap-2">
                          <span className="text-sm">{metric.label}</span>
                          {metric.isKey && (
                            <Badge variant="outline" className="text-xs bg-primary/10 border-primary/30">
                              KEY
                            </Badge>
                          )}
                          {metric.isDriver && (
                            <Badge variant="outline" className="text-xs bg-accent/10 border-accent/30 text-accent">
                              DRIVER
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      
                      {groupBy === "quarter" ? (
                        quarterlyData.map((q) => {
                          const plannedValue = getQuarterlyValue(q, metric.plannedField, "planned");
                          const executedValue = getQuarterlyValue(q, metric.plannedField, "executed");
                          
                          return (
                            <TableCell key={q.label} className="text-center">
                              {viewMode === "compare" ? (
                                <div className="space-y-1">
                                  <div className="text-xs text-muted-foreground">
                                    P: {formatValue(plannedValue, metric.type)}
                                  </div>
                                  <div className="text-sm font-medium">
                                    E: {formatValue(executedValue, metric.type)}
                                  </div>
                                </div>
                              ) : showPlanned ? (
                                <span className="font-mono text-sm">
                                  {formatValue(plannedValue, metric.type)}
                                </span>
                              ) : (
                                <span className="font-mono text-sm">
                                  {formatValue(executedValue, metric.type)}
                                </span>
                              )}
                            </TableCell>
                          );
                        })
                      ) : (
                        planningRows.map((row) => {
                          const plannedValue = getMetricValue(row, metric.plannedField, "planned");
                          const executedValue = getMetricValue(row, metric.plannedField, "executed");
                          const variance = plannedValue > 0 ? ((executedValue - plannedValue) / plannedValue) * 100 : 0;
                          
                          return (
                            <TableCell key={row.month} className="text-center">
                              {viewMode === "compare" ? (
                                <div className="space-y-1">
                                  <div className="text-xs text-muted-foreground">
                                    {formatValue(plannedValue, metric.type)}
                                  </div>
                                  <div className={cn(
                                    "text-sm font-medium flex items-center justify-center gap-1",
                                    variance >= 0 ? "text-success" : "text-destructive"
                                  )}>
                                    {formatValue(executedValue, metric.type)}
                                    {executedValue > 0 && (
                                      variance >= 0 ? (
                                        <TrendingUp className="h-3 w-3" />
                                      ) : (
                                        <TrendingDown className="h-3 w-3" />
                                      )
                                    )}
                                  </div>
                                </div>
                              ) : showPlanned ? (
                                <span className="font-mono text-sm">
                                  {formatValue(plannedValue, metric.type)}
                                </span>
                              ) : (
                                <span className="font-mono text-sm">
                                  {formatValue(executedValue, metric.type)}
                                </span>
                              )}
                            </TableCell>
                          );
                        })
                      )}
                      
                      {/* Total column */}
                      <TableCell className="text-center bg-primary/5 font-semibold">
                        {metric.type === "percent" || metric.type === "multiplier" ? (
                          <span className="font-mono">
                            {formatValue(
                              showPlanned 
                                ? (totals.planned as any)[metric.plannedField] 
                                : (totals.executed as any)[metric.plannedField],
                              metric.type
                            )}
                          </span>
                        ) : (
                          <span className="font-mono">
                            {formatValue(
                              showPlanned 
                                ? (totals.planned as any)[metric.plannedField] 
                                : (totals.executed as any)[metric.plannedField],
                              metric.type
                            )}
                          </span>
                        )}
                      </TableCell>
                      
                      {/* Average column */}
                      <TableCell className="text-center bg-primary/5">
                        <span className="font-mono text-sm text-muted-foreground">
                          {formatValue(
                            (showPlanned 
                              ? (totals.planned as any)[metric.plannedField] 
                              : (totals.executed as any)[metric.plannedField]) / 12,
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
