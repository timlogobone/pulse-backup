import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight, Minus, Eye, EyeOff, SlidersHorizontal, Info } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatCurrency, formatPercentRaw } from "@/lib/constants";
import { EditableDriverCell } from "./EditableDriverCell";
import { MonthDriver, CalculatedMetrics, calculateMetricsFromDrivers } from "@/hooks/useMonthDrivers";

interface PlanningDataTableProps {
  monthDrivers: MonthDriver[];
  onUpdateDriver: (month: number, field: keyof MonthDriver, value: number) => void;
  executedData?: Record<number, CalculatedMetrics & Partial<MonthDriver>>;
  historicalDrivers?: MonthDriver[];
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
  tooltip: string;
  /** If true, this metric is only shown in "details" mode */
  detailOnly?: boolean;
  /** If true, this is a computed row (not a driver or calculated field) */
  isComputed?: boolean;
}

interface MetricGroup {
  key: string;
  label: string;
  bgColor: string;
  metrics: MetricConfig[];
}

const METRIC_TOOLTIPS: Record<string, string> = {
  revenue_captured: "Receita total gerada antes de cancelamentos e reprovações",
  revenue_acquisition: "Receita proveniente de clientes novos (primeira compra)",
  revenue_retention: "Receita proveniente de clientes recorrentes",
  revenue_billed: "Receita efetivamente faturada após aprovação dos pedidos",
  revenue_cancelled: "Receita cancelada ou reprovada (Captada − Faturada)",
  retention_rate: "Percentual de clientes que retornam para nova compra",
  approval_rate: "Percentual de pedidos que são aprovados pelo gateway de pagamento",
  orders_captured: "Total de pedidos captados no período, incluindo pendentes",
  orders_acquisition: "Pedidos realizados por clientes novos",
  orders_retention: "Pedidos realizados por clientes recorrentes",
  orders_billed: "Pedidos efetivamente aprovados e faturados",
  ticket: "Valor médio por pedido captado",
  conv_rate: "Percentual de sessões que resultam em pedido",
  cpa: "Custo por aquisição real: investimento total dividido por pedidos captados",
  cac: "Custo de aquisição de cliente: investimento dividido por pedidos de novos clientes",
  spend_total: "Soma de todos os investimentos em mídia, grupos e impulsionamentos",
  spend_media: "Investimento em mídia paga (Google Ads + Meta Ads)",
  spend_grupos: "Investimento em grupos de WhatsApp, email marketing e CRM",
  spend_impulso: "Investimento em impulsionamentos de posts nas redes sociais",
  sessions_total: "Total de sessões no site (mídia paga + orgânicas)",
  sessions_media: "Sessões geradas por mídia paga (calculado: investimento / CPS)",
  sessions_organic: "Sessões orgânicas (SEO, direto, social, email)",
  pct_sessions_media: "Percentual das sessões totais vindas de mídia paga",
  cps_media: "Custo por sessão da mídia paga",
  cps_total: "Custo por sessão geral considerando todo investimento",
  roas_captured: "Retorno sobre investimento baseado na receita captada",
  roas_billed: "Retorno sobre investimento baseado na receita faturada",
  pct_media: "Percentual do investimento total sobre a receita faturada (Investimento / Receita Faturada)",
  comp_mom: "Crescimento da receita captada comparado ao mês anterior",
  comp_yoy: "Crescimento da receita captada comparado ao mesmo mês do ano anterior (planejamento histórico)",
  peso_mes: "Peso do mês na receita captada anual (Receita Mês / Receita Anual)",
};

const METRIC_GROUPS: MetricGroup[] = [
  {
    key: "receita",
    label: "RECEITA",
    bgColor: "bg-blue-600",
    metrics: [
      { key: "revenue_captured", label: "Receita Captada", type: "currency", isKey: true, calculatedField: "revenue_captured", tooltip: METRIC_TOOLTIPS.revenue_captured },
      { key: "revenue_acquisition", label: "Aquisição", type: "currency", calculatedField: "revenue_acquisition", indent: 1, detailOnly: true, tooltip: METRIC_TOOLTIPS.revenue_acquisition },
      { key: "revenue_retention", label: "Retenção", type: "currency", calculatedField: "revenue_retention", indent: 1, detailOnly: true, tooltip: METRIC_TOOLTIPS.revenue_retention },
      { key: "retention_rate", label: "% Retenção", type: "percent", isDriver: true, driverField: "retention_rate", tooltip: METRIC_TOOLTIPS.retention_rate },
      { key: "revenue_billed", label: "Receita Faturada", type: "currency", isKey: true, calculatedField: "revenue_billed", tooltip: METRIC_TOOLTIPS.revenue_billed },
      { key: "revenue_cancelled", label: "Cancelada", type: "currency", calculatedField: "revenue_cancelled", indent: 1, detailOnly: true, tooltip: METRIC_TOOLTIPS.revenue_cancelled },
      { key: "approval_rate", label: "% Aprovação", type: "percent", isDriver: true, driverField: "approval_rate", tooltip: METRIC_TOOLTIPS.approval_rate },
    ],
  },
  {
    key: "pedidos",
    label: "PEDIDOS",
    bgColor: "bg-violet-600",
    metrics: [
      { key: "orders_captured", label: "Pedidos Captados", type: "number", isKey: true, calculatedField: "orders_captured", tooltip: METRIC_TOOLTIPS.orders_captured },
      { key: "orders_acquisition", label: "Aquisição", type: "number", calculatedField: "orders_acquisition", indent: 1, detailOnly: true, tooltip: METRIC_TOOLTIPS.orders_acquisition },
      { key: "orders_retention", label: "Retenção", type: "number", calculatedField: "orders_retention", indent: 1, detailOnly: true, tooltip: METRIC_TOOLTIPS.orders_retention },
      { key: "orders_billed", label: "Pedidos Faturados", type: "number", isKey: true, calculatedField: "orders_billed", tooltip: METRIC_TOOLTIPS.orders_billed },
      { key: "ticket", label: "Ticket Médio", type: "currency", isDriver: true, driverField: "ticket", tooltip: METRIC_TOOLTIPS.ticket },
      { key: "conv_rate", label: "Taxa Conversão", type: "percent", isDriver: true, driverField: "conv_rate", tooltip: METRIC_TOOLTIPS.conv_rate },
    ],
  },
  {
    key: "investimentos",
    label: "INVESTIMENTOS",
    bgColor: "bg-amber-600",
    metrics: [
      { key: "spend_total", label: "Investimento Total", type: "currency", isKey: true, calculatedField: "spend_total", tooltip: METRIC_TOOLTIPS.spend_total },
      { key: "spend_media", label: "Mídia Paga", type: "currency", isDriver: true, driverField: "spend_media", indent: 1, tooltip: METRIC_TOOLTIPS.spend_media },
      { key: "spend_grupos", label: "Grupos VIP", type: "currency", isDriver: true, driverField: "spend_grupos", indent: 1, tooltip: METRIC_TOOLTIPS.spend_grupos },
      { key: "spend_impulso", label: "Impulsionamentos", type: "currency", isDriver: true, driverField: "spend_impulso", indent: 1, tooltip: METRIC_TOOLTIPS.spend_impulso },
      { key: "cac", label: "CAC", type: "currency", calculatedField: "cac", detailOnly: true, tooltip: METRIC_TOOLTIPS.cac },
      { key: "cpa", label: "CPA (Real)", type: "currency", calculatedField: "cpa", detailOnly: true, tooltip: METRIC_TOOLTIPS.cpa },
    ],
  },
  {
    key: "trafego",
    label: "TRÁFEGO",
    bgColor: "bg-cyan-600",
    metrics: [
      { key: "sessions_total", label: "Sessões Totais", type: "number", calculatedField: "sessions_total", tooltip: METRIC_TOOLTIPS.sessions_total },
      { key: "sessions_media", label: "Mídia", type: "number", calculatedField: "sessions_media", indent: 1, detailOnly: true, tooltip: METRIC_TOOLTIPS.sessions_media },
      { key: "sessions_organic", label: "Orgânicas", type: "number", isDriver: true, driverField: "sessions_organic", indent: 1, tooltip: METRIC_TOOLTIPS.sessions_organic },
      { key: "pct_sessions_media", label: "% Mídia", type: "percent", calculatedField: "pct_sessions_media", detailOnly: true, tooltip: METRIC_TOOLTIPS.pct_sessions_media },
      { key: "cps_total", label: "CPS Geral", type: "currency", calculatedField: "cps_total", detailOnly: true, tooltip: METRIC_TOOLTIPS.cps_total },
      { key: "cps_media", label: "CPS Mídia", type: "currency", isDriver: true, driverField: "cps_media", tooltip: METRIC_TOOLTIPS.cps_media },
    ],
  },
  {
    key: "eficiencia",
    label: "EFICIÊNCIA",
    bgColor: "bg-emerald-600",
    metrics: [
      { key: "roas_captured", label: "ROAS Captado", type: "multiplier", isKey: true, calculatedField: "roas_captured", tooltip: METRIC_TOOLTIPS.roas_captured },
      { key: "roas_billed", label: "ROAS Faturado", type: "multiplier", isKey: true, calculatedField: "roas_billed", tooltip: METRIC_TOOLTIPS.roas_billed },
      { key: "comp_mom", label: "Comp. Mês a Mês", type: "percent", isComputed: true, tooltip: METRIC_TOOLTIPS.comp_mom },
      { key: "comp_yoy", label: "Comp. Ano a Ano", type: "percent", isComputed: true, tooltip: METRIC_TOOLTIPS.comp_yoy },
      { key: "adcost", label: "AdCost", type: "percent", isKey: true, calculatedField: "pct_media", tooltip: METRIC_TOOLTIPS.pct_media },
      { key: "peso_mes", label: "Peso / Mês", type: "percent", isComputed: true, tooltip: METRIC_TOOLTIPS.peso_mes },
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

type ViewFilter = "all" | "summary" | "drivers";

function formatValue(value: number | undefined | null, type: string): string {
  if (value === undefined || value === null || isNaN(value)) return "-";
  if (!isFinite(value)) return "-";
  switch (type) {
    case "currency": return formatCurrency(value);
    case "percent": return formatPercentRaw(value, 1);
    case "multiplier": return `${value.toFixed(2)}x`;
    case "number": return Math.round(value).toLocaleString("pt-BR");
    default: return String(value);
  }
}

function getMonthData(monthDrivers: MonthDriver[], month: number): MonthDriver {
  return monthDrivers.find((d) => d.month === month) || {
    account_id: "", year: 0, month,
    retention_rate: null, approval_rate: null, conv_rate: null, ticket: null,
    cps_media: null, spend_media: null, spend_grupos: null, spend_impulso: null, sessions_organic: null,
  };
}

export function PlanningDataTable({
  monthDrivers, onUpdateDriver, executedData, historicalDrivers, viewMode, title = "Planejamento", isEditable = true,
}: PlanningDataTableProps) {
  const [expandedQuarters, setExpandedQuarters] = useState<number[]>([1]);
  const [isExpanded, setIsExpanded] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [viewFilter, setViewFilter] = useState<ViewFilter>("all");

  const toggleQuarter = (q: number) => {
    setExpandedQuarters((prev) => prev.includes(q) ? prev.filter((x) => x !== q) : [...prev, q]);
  };

  // Calculate metrics for each month
  const monthMetrics: Record<number, CalculatedMetrics> = {};
  for (let m = 1; m <= 12; m++) {
    monthMetrics[m] = calculateMetricsFromDrivers(getMonthData(monthDrivers, m));
  }

  // Annual totals
  const { annualDrivers, annualMetrics, monthCount } = useMemo(() => {
    const ad: Partial<MonthDriver> = {
      retention_rate: 0, approval_rate: 0, conv_rate: 0, ticket: 0, cps_media: 0,
      spend_media: 0, spend_grupos: 0, spend_impulso: 0, sessions_organic: 0,
    };
    let mc = 0;
    for (let m = 1; m <= 12; m++) {
      const d = getMonthData(monthDrivers, m);
      if (d.spend_media || d.sessions_organic || d.spend_grupos || d.spend_impulso) {
        ad.retention_rate! += d.retention_rate || 0;
        ad.approval_rate! += d.approval_rate || 0;
        ad.conv_rate! += d.conv_rate || 0;
        ad.ticket! += d.ticket || 0;
        ad.cps_media! += d.cps_media || 0;
        ad.spend_media! += d.spend_media || 0;
        ad.spend_grupos! += d.spend_grupos || 0;
        ad.spend_impulso! += d.spend_impulso || 0;
        ad.sessions_organic! += d.sessions_organic || 0;
        mc++;
      }
    }
    if (mc > 0) {
      ad.retention_rate! /= mc; ad.approval_rate! /= mc; ad.conv_rate! /= mc;
      ad.ticket! /= mc; ad.cps_media! /= mc;
    }
    return { annualDrivers: ad, annualMetrics: calculateMetricsFromDrivers(ad), monthCount: mc };
  }, [monthDrivers]);

  // Quarterly totals
  const quarterlyMetrics = useMemo(() => {
    const result: Record<number, { drivers: Partial<MonthDriver>; calculated: CalculatedMetrics }> = {};
    QUARTERS.forEach((q) => {
      const qd: Partial<MonthDriver> = {
        retention_rate: 0, approval_rate: 0, conv_rate: 0, ticket: 0, cps_media: 0,
        spend_media: 0, spend_grupos: 0, spend_impulso: 0, sessions_organic: 0,
      };
      let count = 0;
      q.months.forEach((m) => {
        const d = getMonthData(monthDrivers, m);
        if (d.spend_media || d.sessions_organic || d.spend_grupos || d.spend_impulso) {
          qd.retention_rate! += d.retention_rate || 0; qd.approval_rate! += d.approval_rate || 0;
          qd.conv_rate! += d.conv_rate || 0; qd.ticket! += d.ticket || 0; qd.cps_media! += d.cps_media || 0;
          qd.spend_media! += d.spend_media || 0; qd.spend_grupos! += d.spend_grupos || 0;
          qd.spend_impulso! += d.spend_impulso || 0; qd.sessions_organic! += d.sessions_organic || 0;
          count++;
        }
      });
      if (count > 0) {
        qd.retention_rate! /= count; qd.approval_rate! /= count; qd.conv_rate! /= count;
        qd.ticket! /= count; qd.cps_media! /= count;
      }
      result[q.quarter] = { drivers: qd, calculated: calculateMetricsFromDrivers(qd) };
    });
    return result;
  }, [monthDrivers]);

  // Historical metrics for YoY comparison
  const historicalMonthMetrics = useMemo(() => {
    if (!historicalDrivers || historicalDrivers.length === 0) return {};
    const result: Record<number, CalculatedMetrics> = {};
    for (let m = 1; m <= 12; m++) {
      const d = historicalDrivers.find((h) => h.month === m);
      if (d) result[m] = calculateMetricsFromDrivers(d);
    }
    return result;
  }, [historicalDrivers]);

  // Compute MoM, YoY, and Peso/Mês for each month
  const getComputedValue = (month: number, metricKey: string): number | null => {
    const revenueThisMonth = monthMetrics[month]?.revenue_captured ?? 0;
    if (metricKey === "comp_mom") {
      if (month === 1) return null;
      const revPrev = monthMetrics[month - 1]?.revenue_captured ?? 0;
      return revPrev > 0 ? ((revenueThisMonth - revPrev) / revPrev) * 100 : null;
    }
    if (metricKey === "comp_yoy") {
      const histRevenue = historicalMonthMetrics[month]?.revenue_captured ?? 0;
      return histRevenue > 0 ? ((revenueThisMonth - histRevenue) / histRevenue) * 100 : null;
    }
    if (metricKey === "peso_mes") {
      const totalAnnual = annualMetrics.revenue_captured;
      return totalAnnual > 0 ? (revenueThisMonth / totalAnnual) * 100 : null;
    }
    if (metricKey === "adcost") {
      return monthMetrics[month]?.pct_media ?? null;
    }
    return null;
  };

  const getValue = (month: number, metric: MetricConfig, source: "planned" | "executed"): number | null => {
    if (metric.isComputed) return getComputedValue(month, metric.key);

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
    if (metric.isComputed) return null; // Computed metrics don't aggregate to quarters simply
    const qData = quarterlyMetrics[quarter];
    if (!qData) return null;
    if (metric.driverField) return qData.drivers[metric.driverField] as number ?? null;
    if (metric.calculatedField) return qData.calculated[metric.calculatedField] ?? null;
    return null;
  };

  const getIndentClass = (indent?: number) => {
    if (!indent) return "";
    if (indent === 1) return "pl-4";
    if (indent === 2) return "pl-8";
    return "";
  };

  // Filter metrics based on viewFilter
  const shouldShowMetric = (metric: MetricConfig): boolean => {
    if (viewFilter === "drivers") return !!metric.isDriver;
    if (viewFilter === "summary") return !metric.detailOnly;
    return true; // "all"
  };

  // Determine which months to show based on selectedMonth
  const isSingleMonth = selectedMonth !== "all";
  const singleMonthNum = isSingleMonth ? parseInt(selectedMonth) : 0;

  // When single month is selected, override quarter expansion
  const getVisibleMonths = (q: typeof QUARTERS[0]): number[] => {
    if (isSingleMonth) {
      return q.months.includes(singleMonthNum) ? [singleMonthNum] : [];
    }
    return expandedQuarters.includes(q.quarter) ? q.months : [];
  };

  const isQuarterVisible = (q: typeof QUARTERS[0]): boolean => {
    if (isSingleMonth) return q.months.includes(singleMonthNum);
    return true;
  };

  return (
    <TooltipProvider delayDuration={200}>
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <Card className="glass-card overflow-hidden border-primary/30 bg-primary/5">
          <CollapsibleTrigger asChild>
            <CardHeader className="py-3 px-4 border-b border-primary/20 bg-primary/10 cursor-pointer hover:bg-primary/15 transition-colors">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Button variant="ghost" size="sm" className="h-6 w-6 p-0 hover:bg-transparent">
                  {isExpanded ? <Minus className="h-4 w-4 text-primary" /> : <ChevronRight className="h-4 w-4 text-primary" />}
                </Button>
                {title}
                <Badge variant="outline" className="bg-primary/20 border-primary/40 text-primary text-[10px]">META</Badge>
              </CardTitle>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            {/* Filter toolbar */}
            <div className="flex items-center gap-2 px-4 py-2 border-b border-border/30 bg-muted/30 flex-wrap">
              {/* Month selector */}
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className="w-[120px] h-8 text-xs">
                  <SelectValue placeholder="Mês" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os meses</SelectItem>
                  {MONTH_NAMES_SHORT.map((name, i) => (
                    <SelectItem key={i + 1} value={String(i + 1)}>{name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* View filter buttons */}
              <div className="flex items-center gap-1 ml-2">
                <Button
                  variant={viewFilter === "all" ? "default" : "outline"}
                  size="sm"
                  className="h-8 text-xs px-3"
                  onClick={() => setViewFilter("all")}
                >
                  <Eye className="h-3.5 w-3.5 mr-1" />
                  Detalhes
                </Button>
                <Button
                  variant={viewFilter === "summary" ? "default" : "outline"}
                  size="sm"
                  className="h-8 text-xs px-3"
                  onClick={() => setViewFilter("summary")}
                >
                  <EyeOff className="h-3.5 w-3.5 mr-1" />
                  Resumo
                </Button>
                <Button
                  variant={viewFilter === "drivers" ? "default" : "outline"}
                  size="sm"
                  className="h-8 text-xs px-3"
                  onClick={() => setViewFilter("drivers")}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 mr-1" />
                  Drivers
                </Button>
              </div>
            </div>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[hsl(215_50%_18%)] hover:bg-[hsl(215_50%_18%)] border-b-0">
                      <TableHead
                        rowSpan={2}
                        className="sticky left-0 bg-[hsl(215_50%_18%)] z-10 min-w-[200px] text-xs font-semibold text-white/90 py-3"
                      >
                        Métrica
                      </TableHead>
                      {QUARTERS.map((q) => {
                        if (!isQuarterVisible(q)) return null;
                        const visibleMonths = getVisibleMonths(q);
                        const isQExpanded = visibleMonths.length > 0;
                        const colSpan = isSingleMonth ? 1 : (isQExpanded ? 3 : 1);

                        return (
                          <TableHead
                            key={q.quarter}
                            colSpan={colSpan}
                            rowSpan={isQExpanded ? 1 : 2}
                            className={cn(
                              "text-center p-0 border-l border-white/10",
                              isQExpanded ? q.color : q.colorCollapsed
                            )}
                          >
                            {!isSingleMonth ? (
                              <Button
                                variant="ghost" size="sm"
                                onClick={() => toggleQuarter(q.quarter)}
                                className="font-semibold hover:bg-white/10 text-xs h-7 text-white w-full rounded-none"
                              >
                                {isQExpanded ? <ChevronDown className="h-3.5 w-3.5 mr-1" /> : <ChevronRight className="h-3.5 w-3.5 mr-1" />}
                                {q.label}
                              </Button>
                            ) : (
                              <span className="text-xs font-semibold text-white px-2">{q.label}</span>
                            )}
                          </TableHead>
                        );
                      })}
                      <TableHead rowSpan={2} className="text-center min-w-[120px] bg-primary/30 font-semibold text-xs text-white py-2">Total</TableHead>
                      <TableHead rowSpan={2} className="text-center min-w-[110px] bg-primary/20 font-medium text-xs text-white/90 py-2">Média</TableHead>
                    </TableRow>
                    <TableRow className="bg-[hsl(215_50%_22%)] hover:bg-[hsl(215_50%_22%)] border-b-0">
                      {QUARTERS.map((q) => {
                        const visibleMonths = getVisibleMonths(q);
                        if (visibleMonths.length === 0) return null;
                        return visibleMonths.map((m) => (
                          <TableHead key={m} className="text-center min-w-[110px] text-xs font-medium text-white/80 py-1.5 border-l border-white/5">
                            {MONTH_NAMES_SHORT[m - 1]}
                          </TableHead>
                        ));
                      })}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {METRIC_GROUPS.map((group) => {
                      const visibleMetrics = group.metrics.filter(shouldShowMetric);
                      if (visibleMetrics.length === 0) return null;

                      return (
                        <React.Fragment key={group.key}>
                          <TableRow className={cn("hover:opacity-90 border-b-0", group.bgColor)}>
                            <TableCell colSpan={100} className="font-bold text-[11px] uppercase tracking-wider text-white py-2 px-4">
                              {group.label}
                            </TableCell>
                          </TableRow>

                          {visibleMetrics.map((metric) => (
                            <TableRow
                              key={metric.key}
                              className={cn(
                                "hover:bg-muted/30 border-b border-border/30",
                                metric.isDriver && "bg-amber-500/8 hover:bg-amber-500/15"
                              )}
                            >
                              <TableCell className={cn(
                                "sticky left-0 z-10 py-2 px-4",
                                metric.isDriver ? "bg-amber-500/10" : "bg-card"
                              )}>
                                <div className={cn("flex items-center gap-2", getIndentClass(metric.indent))}>
                                  {metric.indent && metric.indent > 0 && (
                                    <span className="text-muted-foreground/50">↳</span>
                                  )}
                                  <span className={cn("text-sm", metric.indent && metric.indent > 0 && "text-foreground/80")}>
                                    {metric.label}
                                  </span>
                                  {metric.isKey && (
                                    <Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4 bg-primary/15 border-primary/40 text-primary font-semibold">KEY</Badge>
                                  )}
                                  {metric.isDriver && (
                                    <Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4 bg-amber-500/25 border-amber-500/50 text-amber-500 font-semibold">DRIVER</Badge>
                                  )}
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Info className="h-3.5 w-3.5 text-muted-foreground/50 cursor-help shrink-0" />
                                    </TooltipTrigger>
                                    <TooltipContent side="right" className="max-w-[250px] text-xs">
                                      {metric.tooltip}
                                    </TooltipContent>
                                  </Tooltip>
                                </div>
                              </TableCell>

                              {QUARTERS.map((q) => {
                                if (!isQuarterVisible(q)) return null;
                                const visibleMonths = getVisibleMonths(q);

                                return (
                                  <React.Fragment key={q.quarter}>
                                    {visibleMonths.length === 0 && (
                                      <TableCell className="text-center p-2 bg-muted/10">
                                        <span className="text-sm tabular-nums font-medium">
                                          {formatValue(getQuarterValue(q.quarter, metric), metric.type)}
                                        </span>
                                      </TableCell>
                                    )}
                                    {visibleMonths.map((m) => {
                                      const value = getValue(m, metric, "planned");
                                      if (metric.isDriver && isEditable && !metric.isComputed) {
                                        return (
                                          <TableCell key={m} className="text-center p-1 bg-amber-500/10">
                                            <EditableDriverCell
                                              value={value}
                                              type={metric.type === "multiplier" ? "number" : metric.type}
                                              onChange={(val) => metric.driverField && onUpdateDriver(m, metric.driverField, val)}
                                            />
                                          </TableCell>
                                        );
                                      }
                                      return (
                                        <TableCell key={m} className="text-center p-2">
                                          <span className="text-sm tabular-nums">{formatValue(value, metric.type)}</span>
                                        </TableCell>
                                      );
                                    })}
                                  </React.Fragment>
                                );
                              })}

                              {/* Total column */}
                              <TableCell className="text-center bg-primary/10 font-semibold p-2">
                                <span className="text-sm tabular-nums">
                                  {metric.isComputed
                                    ? "-"
                                    : (metric.type === "percent" || metric.type === "multiplier"
                                      ? formatValue(
                                          metric.driverField ? annualDrivers[metric.driverField] as number
                                            : metric.calculatedField ? annualMetrics[metric.calculatedField] : null,
                                          metric.type
                                        )
                                      : formatValue(
                                          metric.calculatedField ? annualMetrics[metric.calculatedField]
                                            : metric.driverField ? annualDrivers[metric.driverField] as number : null,
                                          metric.type
                                        )
                                    )}
                                </span>
                              </TableCell>

                              {/* Average column */}
                              <TableCell className="text-center bg-primary/5 p-2">
                                <span className="text-sm tabular-nums text-muted-foreground">
                                  {metric.isComputed
                                    ? "-"
                                    : formatValue(
                                      (() => {
                                        if (metric.driverField) return annualDrivers[metric.driverField] as number ?? null;
                                        if (metric.calculatedField) {
                                          const total = annualMetrics[metric.calculatedField];
                                          if (["currency", "number"].includes(metric.type) && monthCount > 0) return total / monthCount;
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
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>
    </TooltipProvider>
  );
}
