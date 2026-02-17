import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight, TrendingUp, TrendingDown, Info, Pencil, Minus, Eye, EyeOff, SlidersHorizontal } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { formatCurrency, formatPercentRaw } from "@/lib/constants";
import { EditableMetricCell } from "./EditableMetricCell";
import { ManualKpi } from "@/hooks/useManualKpi";

interface ExecutedDataTableProps {
  executedData: Record<number, {
    revenue?: number;
    revenue_captured?: number;
    orders_captured?: number;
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
    days_with_data?: number;
    last_day_with_data?: number;
  }>;
  plannedData?: Record<number, {
    revenue?: number;
    revenue_captured?: number;
    orders?: number;
    orders_captured?: number;
    spend?: number;
    sessions?: number;
    sessions_media?: number;
    sessions_organic?: number;
    cps_media?: number;
    approval_rate?: number;
    retention_rate?: number;
  }>;
  manualData?: Record<number, ManualKpi>;
  onUpdateManualKpi?: (values: { month: number; retention_rate?: number | null; orders_pending?: number | null; revenue_pending?: number | null }) => void;
  title?: string;
  year: number;
  showVariance?: boolean;
  previousYearExecutedData?: Record<number, { revenue_captured?: number }>;
}

interface MetricConfig {
  key: string;
  label: string;
  type: "currency" | "percent" | "number" | "multiplier";
  field?: string;
  plannedField?: string;
  indent?: number;
  isRate?: boolean;
  isManual?: boolean;
  manualField?: keyof ManualKpi;
  isKey?: boolean;
  detailOnly?: boolean;
  isComputed?: boolean;
  tooltip: string;
}

interface MetricGroup {
  key: string;
  label: string;
  bgColor: string;
  metrics: MetricConfig[];
}

const METRIC_TOOLTIPS: Record<string, string> = {
  revenue_captured: "Receita total gerada antes de cancelamentos e reprovações",
  revenue: "Receita efetivamente faturada após aprovação dos pedidos",
  revenue_cancelled: "Receita cancelada ou reprovada (Captada − Faturada)",
  approval_rate: "Percentual de pedidos que são aprovados pelo gateway de pagamento",
  orders_captured: "Total de pedidos captados no período, incluindo pendentes",
  orders_paid: "Pedidos efetivamente aprovados e faturados",
  avg_ticket: "Valor médio por pedido captado",
  conv_rate: "Percentual de sessões que resultam em pedido",
  retention_rate: "Percentual de clientes que retornam para nova compra",
  acquisition_rate: "Percentual de clientes novos (100% − % Retenção)",
  spend: "Soma de todos os investimentos em mídia paga",
  cac: "Custo de aquisição de cliente: investimento / pedidos de novos clientes",
  cpa: "Custo por aquisição real: investimento / pedidos captados",
  sessions: "Total de sessões no site (mídia paga + orgânicas)",
  sessions_media: "Sessões geradas por mídia paga",
  sessions_organic: "Sessões orgânicas (SEO, direto, social, email)",
  pct_sessions_media: "Percentual das sessões totais vindas de mídia paga",
  cps_media: "Custo por sessão da mídia paga",
  cps: "Custo por sessão geral considerando todo investimento",
  roas: "Retorno sobre investimento baseado na receita captada",
  roas_billed: "Retorno sobre investimento baseado na receita faturada",
  adcost: "Percentual do investimento total sobre a receita faturada (Investimento / Receita Faturada)",
  comp_mom: "Crescimento da receita captada comparado ao mês anterior",
  comp_yoy: "Crescimento da receita captada comparado ao mesmo mês do ano anterior",
  peso_mes: "Peso do mês na receita captada anual (Receita Mês / Receita Anual)",
};

const METRIC_GROUPS: MetricGroup[] = [
  {
    key: "receita",
    label: "RECEITA",
    bgColor: "bg-blue-600",
    metrics: [
      { key: "revenue_captured", label: "Receita Captada", type: "currency", field: "revenue_captured", plannedField: "revenue_captured", isRate: false, isKey: true, tooltip: METRIC_TOOLTIPS.revenue_captured },
      { key: "revenue_acquisition", label: "Aquisição", type: "currency", isComputed: true, indent: 1, detailOnly: true, tooltip: "Receita proveniente de clientes novos (primeira compra)" },
      { key: "revenue_retention", label: "Retenção", type: "currency", isComputed: true, indent: 1, detailOnly: true, tooltip: "Receita proveniente de clientes recorrentes" },
      { key: "retention_rate", label: "% Retenção", type: "percent", field: "retention_rate", plannedField: "retention_rate", isManual: true, manualField: "retention_rate", isRate: true, tooltip: METRIC_TOOLTIPS.retention_rate },
      { key: "revenue", label: "Receita Faturada", type: "currency", field: "revenue", plannedField: "revenue", isRate: false, isKey: true, tooltip: METRIC_TOOLTIPS.revenue },
      { key: "revenue_cancelled", label: "Cancelada", type: "currency", isComputed: true, indent: 1, detailOnly: true, tooltip: METRIC_TOOLTIPS.revenue_cancelled },
      { key: "approval_rate", label: "% Aprovação", type: "percent", field: "approval_rate", plannedField: "approval_rate", isRate: true, tooltip: METRIC_TOOLTIPS.approval_rate },
    ],
  },
  {
    key: "pedidos",
    label: "PEDIDOS",
    bgColor: "bg-violet-600",
    metrics: [
      { key: "orders_captured", label: "Pedidos Captados", type: "number", field: "orders_captured", plannedField: "orders_captured", isRate: false, isKey: true, tooltip: METRIC_TOOLTIPS.orders_captured },
      { key: "orders_acquisition", label: "Aquisição", type: "number", isComputed: true, indent: 1, detailOnly: true, tooltip: "Pedidos realizados por clientes novos" },
      { key: "orders_retention", label: "Retenção", type: "number", isComputed: true, indent: 1, detailOnly: true, tooltip: "Pedidos realizados por clientes recorrentes" },
      { key: "orders_paid", label: "Pedidos Faturados", type: "number", field: "orders_paid", isRate: false, isKey: true, tooltip: METRIC_TOOLTIPS.orders_paid },
      { key: "avg_ticket", label: "Ticket Médio", type: "currency", field: "avg_ticket", isRate: true, tooltip: METRIC_TOOLTIPS.avg_ticket },
      { key: "conv_rate", label: "Taxa Conversão", type: "percent", field: "conv_rate", isRate: true, tooltip: METRIC_TOOLTIPS.conv_rate },
    ],
  },
  {
    key: "investimentos",
    label: "INVESTIMENTOS",
    bgColor: "bg-amber-600",
    metrics: [
      { key: "spend", label: "Investimento Total", type: "currency", field: "spend", plannedField: "spend", isRate: false, isKey: true, tooltip: METRIC_TOOLTIPS.spend },
      { key: "cac", label: "CAC", type: "currency", isComputed: true, detailOnly: true, tooltip: METRIC_TOOLTIPS.cac },
      { key: "cpa", label: "CPA (Real)", type: "currency", isComputed: true, detailOnly: true, tooltip: METRIC_TOOLTIPS.cpa },
    ],
  },
  {
    key: "trafego",
    label: "TRÁFEGO",
    bgColor: "bg-cyan-600",
    metrics: [
      { key: "sessions", label: "Sessões Totais", type: "number", field: "sessions", plannedField: "sessions", isRate: false, tooltip: METRIC_TOOLTIPS.sessions },
      { key: "sessions_media", label: "Mídia", type: "number", field: "sessions_media", plannedField: "sessions_media", isRate: false, indent: 1, detailOnly: true, tooltip: METRIC_TOOLTIPS.sessions_media },
      { key: "sessions_organic", label: "Orgânicas", type: "number", field: "sessions_organic", plannedField: "sessions_organic", isRate: false, indent: 1, tooltip: METRIC_TOOLTIPS.sessions_organic },
      { key: "pct_sessions_media", label: "% Mídia", type: "percent", isComputed: true, detailOnly: true, tooltip: METRIC_TOOLTIPS.pct_sessions_media },
      { key: "cps", label: "CPS Geral", type: "currency", field: "cps", isRate: true, detailOnly: true, tooltip: METRIC_TOOLTIPS.cps },
      { key: "cps_media", label: "CPS Mídia", type: "currency", field: "cps_media", plannedField: "cps_media", isRate: true, tooltip: METRIC_TOOLTIPS.cps_media },
    ],
  },
  {
    key: "eficiencia",
    label: "EFICIÊNCIA",
    bgColor: "bg-emerald-600",
    metrics: [
      { key: "roas", label: "ROAS Captado", type: "multiplier", field: "roas", isRate: true, isKey: true, tooltip: METRIC_TOOLTIPS.roas },
      { key: "roas_billed", label: "ROAS Faturado", type: "multiplier", isComputed: true, isKey: true, tooltip: METRIC_TOOLTIPS.roas_billed },
      { key: "comp_mom", label: "Comp. Mês a Mês", type: "percent", isComputed: true, tooltip: METRIC_TOOLTIPS.comp_mom },
      { key: "comp_yoy", label: "Comp. Ano a Ano", type: "percent", isComputed: true, tooltip: METRIC_TOOLTIPS.comp_yoy },
      { key: "adcost", label: "AdCost", type: "percent", isComputed: true, isKey: true, tooltip: METRIC_TOOLTIPS.adcost },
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

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function getElapsedDays(year: number, month: number): number {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (year < currentYear || (year === currentYear && month < currentMonth)) return getDaysInMonth(year, month);
  if (year === currentYear && month === currentMonth) return now.getDate();
  return 0;
}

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

interface ProRataInfo {
  planned: number;
  proRata: number;
  daysElapsed: number;
  totalDays: number;
}

function calculateProRataVariance(
  executed: number | undefined,
  planned: number | undefined,
  daysElapsed: number,
  totalDays: number,
  isRate: boolean
): { variance: number | null; proRataInfo: ProRataInfo | null } {
  if (!executed || !planned || planned === 0 || totalDays === 0) return { variance: null, proRataInfo: null };
  if (isRate) {
    return { variance: ((executed - planned) / planned) * 100, proRataInfo: null };
  }
  const proRataFactor = daysElapsed / totalDays;
  const proRataPlanned = planned * proRataFactor;
  if (proRataPlanned === 0) return { variance: null, proRataInfo: null };
  return {
    variance: ((executed - proRataPlanned) / proRataPlanned) * 100,
    proRataInfo: { planned, proRata: proRataPlanned, daysElapsed, totalDays },
  };
}

function VarianceBadge({ variance, proRataInfo, metricType }: { variance: number | null; proRataInfo?: ProRataInfo | null; metricType?: string }) {
  if (variance === null) return null;
  const isPositive = variance >= 0;
  const absVariance = Math.abs(variance);

  const badge = (
    <span className={cn(
      "inline-flex items-center gap-0.5 text-[10px] font-medium px-1 py-0.5 rounded",
      isPositive ? "text-emerald-400 bg-emerald-500/20" : "text-red-400 bg-red-500/20"
    )}>
      {isPositive ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
      {absVariance.toFixed(1)}%
    </span>
  );

  if (!proRataInfo) return badge;

  const fmt = (val: number) => metricType === "currency" ? formatCurrency(val) : metricType === "number" ? Math.round(val).toLocaleString("pt-BR") : val.toFixed(0);

  return (
    <Tooltip>
      <TooltipTrigger asChild><span className="cursor-help">{badge}</span></TooltipTrigger>
      <TooltipContent side="top" className="text-xs max-w-[220px]">
        <div className="space-y-1">
          <p className="font-medium flex items-center gap-1"><Info className="h-3 w-3" /> Cálculo Pró-rata</p>
          <p>Meta mensal: {fmt(proRataInfo.planned)}</p>
          <p>Meta pró-rata ({proRataInfo.daysElapsed}/{proRataInfo.totalDays} dias): {fmt(proRataInfo.proRata)}</p>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

export function ExecutedDataTable({
  executedData,
  plannedData,
  manualData = {},
  onUpdateManualKpi,
  title = "Atingimento",
  year,
  showVariance = true,
  previousYearExecutedData,
}: ExecutedDataTableProps) {
  const [expandedQuarters, setExpandedQuarters] = useState<number[]>([1]);
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [viewFilter, setViewFilter] = useState<ViewFilter>("all");

  const toggleQuarter = (q: number) => {
    setExpandedQuarters((prev) => prev.includes(q) ? prev.filter((x) => x !== q) : [...prev, q]);
  };

  const isSingleMonth = selectedMonth !== "all";
  const singleMonthNum = isSingleMonth ? parseInt(selectedMonth) : 0;

  const getVisibleMonths = (q: typeof QUARTERS[0]): number[] => {
    if (isSingleMonth) return q.months.includes(singleMonthNum) ? [singleMonthNum] : [];
    return expandedQuarters.includes(q.quarter) ? q.months : [];
  };

  const isQuarterVisible = (q: typeof QUARTERS[0]): boolean => {
    if (isSingleMonth) return q.months.includes(singleMonthNum);
    return true;
  };

  const shouldShowMetric = (metric: MetricConfig): boolean => {
    if (viewFilter === "drivers") return !!metric.isManual;
    if (viewFilter === "summary") return !metric.detailOnly;
    return true;
  };

  // Get value for a month
  const getMonthValue = (month: number, metric: MetricConfig): number | null => {
    const ed = executedData[month];
    const md = manualData[month];

    if (metric.isManual && metric.manualField) return md?.[metric.manualField] as number | null ?? null;
    if (metric.field && ed && metric.field in ed) return ed[metric.field as keyof typeof ed] as number ?? null;
    return null;
  };

  // Computed values for executed data
  const getComputedValue = (month: number, metricKey: string): number | null => {
    const revCaptured = executedData[month]?.revenue_captured ?? 0;
    const revBilled = executedData[month]?.revenue ?? 0;
    const spend = executedData[month]?.spend ?? 0;
    const retRate = manualData[month]?.retention_rate;

    if (metricKey === "revenue_cancelled") {
      return revCaptured > 0 ? revCaptured - revBilled : null;
    }
    if (metricKey === "revenue_retention") {
      if (retRate !== undefined && retRate !== null && revCaptured > 0) {
        return revCaptured * (retRate / 100);
      }
      return null;
    }
    if (metricKey === "revenue_acquisition") {
      if (retRate !== undefined && retRate !== null && revCaptured > 0) {
        return revCaptured * (1 - retRate / 100);
      }
      return null;
    }
    if (metricKey === "orders_retention") {
      const orders = executedData[month]?.orders_captured ?? 0;
      if (retRate !== undefined && retRate !== null && orders > 0) {
        return Math.round(orders * (retRate / 100));
      }
      return null;
    }
    if (metricKey === "orders_acquisition") {
      const orders = executedData[month]?.orders_captured ?? 0;
      if (retRate !== undefined && retRate !== null && orders > 0) {
        return Math.round(orders * (1 - retRate / 100));
      }
      return null;
    }
    if (metricKey === "roas_billed") {
      return spend > 0 ? revBilled / spend : null;
    }
    if (metricKey === "pct_sessions_media") {
      const total = executedData[month]?.sessions ?? 0;
      const media = executedData[month]?.sessions_media ?? 0;
      return total > 0 ? (media / total) * 100 : null;
    }
    if (metricKey === "cac") {
      const orders = executedData[month]?.orders_captured ?? 0;
      if (orders > 0 && retRate !== undefined && retRate !== null) {
        const acqOrders = orders * (1 - retRate / 100);
        return acqOrders > 0 ? spend / acqOrders : null;
      }
      return null;
    }
    if (metricKey === "cpa") {
      const orders = executedData[month]?.orders_captured ?? 0;
      return orders > 0 ? spend / orders : null;
    }
    if (metricKey === "adcost") {
      return revBilled > 0 ? (spend / revBilled) * 100 : null;
    }
    if (metricKey === "comp_mom") {
      if (month === 1) return null;
      const prevRev = executedData[month - 1]?.revenue_captured ?? 0;
      return prevRev > 0 ? ((revCaptured - prevRev) / prevRev) * 100 : null;
    }
    if (metricKey === "comp_yoy") {
      const histRev = previousYearExecutedData?.[month]?.revenue_captured ?? 0;
      return histRev > 0 ? ((revCaptured - histRev) / histRev) * 100 : null;
    }
    if (metricKey === "peso_mes") {
      let totalAnnual = 0;
      for (let m = 1; m <= 12; m++) totalAnnual += executedData[m]?.revenue_captured ?? 0;
      return totalAnnual > 0 ? (revCaptured / totalAnnual) * 100 : null;
    }
    return null;
  };

  const getEffectiveValue = (month: number, metric: MetricConfig): number | null => {
    if (metric.isComputed) return getComputedValue(month, metric.key);
    return getMonthValue(month, metric);
  };

  // Quarter aggregation
  const getQuarterValue = (quarter: number, metric: MetricConfig): number | null => {
    if (metric.isComputed) return null;
    const q = QUARTERS.find((q) => q.quarter === quarter);
    if (!q) return null;
    let sum = 0, count = 0;
    q.months.forEach((m) => {
      const val = getMonthValue(m, metric);
      if (val !== null && !isNaN(val)) { sum += val; count++; }
    });
    if (count === 0) return null;
    return (metric.type === "percent" || metric.type === "multiplier" || metric.isRate) ? sum / count : sum;
  };

  // Annual totals
  const getAnnualValue = (metric: MetricConfig): number | null => {
    if (metric.isComputed) return null;
    // computed metrics like cac/cpa/revenue_cancelled are now isComputed, handled above
    let sum = 0, count = 0;
    for (let m = 1; m <= 12; m++) {
      const val = getMonthValue(m, metric);
      if (val !== null && !isNaN(val)) { sum += val; count++; }
    }
    if (count === 0) return null;
    return (metric.type === "percent" || metric.type === "multiplier" || metric.isRate) ? sum / count : sum;
  };

  const getAverageValue = (metric: MetricConfig): number | null => {
    const total = getAnnualValue(metric);
    if (total === null) return null;
    if (metric.type === "percent" || metric.type === "multiplier" || metric.isRate) return total;
    let count = 0;
    for (let m = 1; m <= 12; m++) {
      if (getMonthValue(m, metric) !== null) count++;
    }
    return count > 0 ? total / count : null;
  };

  // Variance helpers
  const getPlannedQuarterValue = (quarter: number, field: string, type: string): number | null => {
    if (!plannedData) return null;
    const q = QUARTERS.find((q) => q.quarter === quarter);
    if (!q) return null;
    let sum = 0, count = 0;
    q.months.forEach((m) => {
      const data = plannedData[m];
      if (data && data[field as keyof typeof data] !== undefined) {
        const val = data[field as keyof typeof data] as number;
        if (!isNaN(val)) { sum += val; count++; }
      }
    });
    if (count === 0) return null;
    return (type === "percent" || type === "multiplier") ? sum / count : sum;
  };

  const getMonthVarianceInfo = (month: number, executedValue: number | undefined, plannedValue: number | undefined, isRate: boolean) => {
    const totalDays = getDaysInMonth(year, month);
    const daysElapsed = executedData[month]?.days_with_data || getElapsedDays(year, month);
    return calculateProRataVariance(executedValue, plannedValue, daysElapsed, totalDays, isRate);
  };

  const getQuarterVarianceInfo = (quarter: number, metric: MetricConfig) => {
    const q = QUARTERS.find((q) => q.quarter === quarter);
    if (!q || !metric.plannedField) return { variance: null, proRataInfo: null };
    const executedValue = getQuarterValue(quarter, metric);
    const plannedValue = getPlannedQuarterValue(quarter, metric.plannedField, metric.type);
    if (executedValue === null || plannedValue === null) return { variance: null, proRataInfo: null };
    if (metric.isRate) {
      const variance = plannedValue !== 0 ? ((executedValue - plannedValue) / plannedValue) * 100 : null;
      return { variance, proRataInfo: null };
    }
    let totalDays = 0, elapsedDays = 0;
    q.months.forEach((m) => { totalDays += getDaysInMonth(year, m); elapsedDays += executedData[m]?.days_with_data || getElapsedDays(year, m); });
    return calculateProRataVariance(executedValue, plannedValue, elapsedDays, totalDays, false);
  };

  const getAnnualPlannedValue = (field: string, type: string): number | null => {
    if (!plannedData) return null;
    let sum = 0, count = 0;
    for (let m = 1; m <= 12; m++) {
      const data = plannedData[m];
      if (data && data[field as keyof typeof data] !== undefined) {
        const val = data[field as keyof typeof data] as number;
        if (!isNaN(val)) { sum += val; count++; }
      }
    }
    if (count === 0) return null;
    return (type === "percent" || type === "multiplier") ? sum / count : sum;
  };

  const getAnnualVarianceInfo = (metric: MetricConfig) => {
    if (!metric.plannedField) return { variance: null, proRataInfo: null };
    const executedValue = getAnnualValue(metric);
    const plannedValue = getAnnualPlannedValue(metric.plannedField, metric.type);
    if (executedValue === null || plannedValue === null) return { variance: null, proRataInfo: null };
    if (metric.isRate) {
      const variance = plannedValue !== 0 ? ((executedValue - plannedValue) / plannedValue) * 100 : null;
      return { variance, proRataInfo: null };
    }
    let totalDays = 0, elapsedDays = 0;
    for (let m = 1; m <= 12; m++) { totalDays += getDaysInMonth(year, m); elapsedDays += executedData[m]?.days_with_data || getElapsedDays(year, m); }
    return calculateProRataVariance(executedValue, plannedValue, elapsedDays, totalDays, false);
  };

  const getIndentClass = (indent?: number) => indent === 1 ? "pl-4" : indent === 2 ? "pl-8" : "";

  const handleManualUpdate = (month: number, field: keyof ManualKpi, value: number | null) => {
    if (onUpdateManualKpi) onUpdateManualKpi({ month, [field]: value });
  };

  const hasData = Object.keys(executedData).length > 0 || Object.keys(manualData).length > 0;

  if (!hasData) {
    return (
      <Card className="glass-card overflow-hidden border-emerald-500/30 bg-emerald-500/5">
        <CardHeader className="py-3 px-4 border-b border-emerald-500/20 bg-emerald-500/10">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            {title} {year}
            <Badge variant="outline" className="bg-emerald-500/20 border-emerald-500/40 text-emerald-400 text-[10px]">REAL</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-8 text-center">
          <p className="text-muted-foreground text-sm">Nenhum dado de atingimento disponível para {year}.</p>
          <p className="text-muted-foreground text-xs mt-2">Os dados serão exibidos quando houver registros na aba Diário.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <TooltipProvider delayDuration={200}>
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <Card className="glass-card overflow-hidden border-emerald-500/30 bg-emerald-500/5">
          <CollapsibleTrigger asChild>
            <CardHeader className="py-3 px-4 border-b border-emerald-500/20 bg-emerald-500/10 cursor-pointer hover:bg-emerald-500/15 transition-colors">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Button variant="ghost" size="sm" className="h-6 w-6 p-0 hover:bg-transparent">
                  {isExpanded ? <Minus className="h-4 w-4 text-emerald-400" /> : <ChevronRight className="h-4 w-4 text-emerald-400" />}
                </Button>
                {title} {year}
                <Badge variant="outline" className="bg-emerald-500/20 border-emerald-500/40 text-emerald-400 text-[10px]">REAL</Badge>
                {showVariance && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info className="h-4 w-4 text-muted-foreground cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent side="right" className="max-w-[250px]">
                      <p className="text-xs">Variâncias são calculadas considerando o pró-rata de dias decorridos.</p>
                    </TooltipContent>
                  </Tooltip>
                )}
                {onUpdateManualKpi && (
                  <Badge variant="outline" className="bg-amber-500/20 border-amber-500/40 text-amber-400 text-[10px] ml-2">
                    <Pencil className="h-3 w-3 mr-1" />
                    Campos Editáveis
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            {/* Filter toolbar */}
            <div className="flex items-center gap-2 px-4 py-2 border-b border-border/30 bg-muted/30 flex-wrap">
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
              <div className="flex items-center gap-1 ml-2">
                <Button variant={viewFilter === "all" ? "default" : "outline"} size="sm" className="h-8 text-xs px-3" onClick={() => setViewFilter("all")}>
                  <Eye className="h-3.5 w-3.5 mr-1" />Detalhes
                </Button>
                <Button variant={viewFilter === "summary" ? "default" : "outline"} size="sm" className="h-8 text-xs px-3" onClick={() => setViewFilter("summary")}>
                  <EyeOff className="h-3.5 w-3.5 mr-1" />Resumo
                </Button>
                <Button variant={viewFilter === "drivers" ? "default" : "outline"} size="sm" className="h-8 text-xs px-3" onClick={() => setViewFilter("drivers")}>
                  <SlidersHorizontal className="h-3.5 w-3.5 mr-1" />Editáveis
                </Button>
              </div>
            </div>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[hsl(160_40%_15%)] hover:bg-[hsl(160_40%_15%)] border-b-0">
                      <TableHead rowSpan={2} className="sticky left-0 bg-[hsl(160_40%_15%)] z-10 min-w-[200px] text-xs font-semibold text-white/90 py-3">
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
                            className={cn("text-center p-0 border-l border-white/10", isQExpanded ? q.color : q.colorCollapsed)}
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
                      <TableHead rowSpan={2} className="text-center min-w-[120px] bg-emerald-600/30 font-semibold text-xs text-white py-2">Total</TableHead>
                      <TableHead rowSpan={2} className="text-center min-w-[110px] bg-emerald-600/20 font-medium text-xs text-white/90 py-2">Média</TableHead>
                    </TableRow>
                    <TableRow className="bg-[hsl(160_40%_18%)] hover:bg-[hsl(160_40%_18%)] border-b-0">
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
                              className={cn("hover:bg-muted/30 border-b border-border/30", metric.isManual && "bg-amber-500/5")}
                            >
                              <TableCell className={cn("sticky left-0 z-10 py-2 px-4", metric.isManual ? "bg-amber-500/10" : "bg-card")}>
                                <div className={cn("flex items-center gap-2", getIndentClass(metric.indent))}>
                                  {metric.indent && metric.indent > 0 && <span className="text-muted-foreground/50">↳</span>}
                                  <span className={cn("text-sm", metric.indent && metric.indent > 0 && "text-foreground/80")}>{metric.label}</span>
                                  {metric.isKey && (
                                    <Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4 bg-emerald-500/15 border-emerald-500/40 text-emerald-400 font-semibold">KEY</Badge>
                                  )}
                                  {metric.isManual && <Pencil className="h-3 w-3 text-amber-500" />}
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Info className="h-3.5 w-3.5 text-muted-foreground/50 cursor-help shrink-0" />
                                    </TooltipTrigger>
                                    <TooltipContent side="right" className="max-w-[250px] text-xs">{metric.tooltip}</TooltipContent>
                                  </Tooltip>
                                </div>
                              </TableCell>

                              {/* Quarter & month columns */}
                              {QUARTERS.map((q) => {
                                if (!isQuarterVisible(q)) return null;
                                const visibleMonths = getVisibleMonths(q);
                                const quarterValue = getQuarterValue(q.quarter, metric);
                                const varianceInfo = showVariance && viewFilter !== "summary" && metric.plannedField ? getQuarterVarianceInfo(q.quarter, metric) : { variance: null, proRataInfo: null };

                                return (
                                  <React.Fragment key={q.quarter}>
                                    {visibleMonths.length === 0 && (
                                      <TableCell className="text-center p-2 bg-muted/10">
                                        <div className="flex flex-col items-center gap-0.5">
                                          <span className="text-sm tabular-nums font-medium">{formatValue(quarterValue, metric.type)}</span>
                                          {varianceInfo.variance !== null && <VarianceBadge variance={varianceInfo.variance} proRataInfo={varianceInfo.proRataInfo} metricType={metric.type} />}
                                        </div>
                                      </TableCell>
                                    )}

                                    {visibleMonths.map((m) => {
                                      const value = getEffectiveValue(m, metric);
                                      const plannedValue = metric.plannedField && plannedData?.[m]
                                        ? plannedData[m][metric.plannedField as keyof typeof plannedData[typeof m]] as number
                                        : null;
                                      const monthVarInfo = showVariance && viewFilter !== "summary" && metric.plannedField
                                        ? getMonthVarianceInfo(m, value ?? undefined, plannedValue ?? undefined, metric.isRate || false)
                                        : { variance: null, proRataInfo: null };

                                      if (metric.isManual && metric.manualField && onUpdateManualKpi) {
                                        return (
                                          <TableCell key={m} className="text-center p-2 bg-amber-500/5">
                                            <div className="flex flex-col items-center gap-0.5">
                                              <EditableMetricCell
                                                value={value}
                                                onSave={(newValue) => handleManualUpdate(m, metric.manualField!, newValue)}
                                                type={metric.type}
                                                isEditable={true}
                                              />
                                              {monthVarInfo.variance !== null && <VarianceBadge variance={monthVarInfo.variance} proRataInfo={monthVarInfo.proRataInfo} metricType={metric.type} />}
                                            </div>
                                          </TableCell>
                                        );
                                      }

                                      return (
                                        <TableCell key={m} className="text-center p-2">
                                          <div className="flex flex-col items-center gap-0.5">
                                            <span className="text-sm tabular-nums">{formatValue(value, metric.type)}</span>
                                            {monthVarInfo.variance !== null && <VarianceBadge variance={monthVarInfo.variance} proRataInfo={monthVarInfo.proRataInfo} metricType={metric.type} />}
                                          </div>
                                        </TableCell>
                                      );
                                    })}
                                  </React.Fragment>
                                );
                              })}

                              {/* Total */}
                              <TableCell className="text-center bg-emerald-500/10 font-semibold p-2">
                                <div className="flex flex-col items-center gap-0.5">
                                  <span className="text-sm tabular-nums">{metric.isComputed ? "-" : formatValue(getAnnualValue(metric), metric.type)}</span>
                                  {!metric.isComputed && showVariance && viewFilter !== "summary" && metric.plannedField && (() => {
                                    const info = getAnnualVarianceInfo(metric);
                                    return info.variance !== null && <VarianceBadge variance={info.variance} proRataInfo={info.proRataInfo} metricType={metric.type} />;
                                  })()}
                                </div>
                              </TableCell>

                              {/* Average */}
                              <TableCell className="text-center bg-emerald-500/5 p-2">
                                <span className="text-sm tabular-nums text-muted-foreground">
                                  {metric.isComputed ? "-" : formatValue(getAverageValue(metric), metric.type)}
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
