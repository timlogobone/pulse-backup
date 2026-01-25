import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight, TrendingUp, TrendingDown, Info, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCurrency, formatPercentRaw } from "@/lib/constants";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
}

interface MetricConfig {
  key: string;
  label: string;
  type: "currency" | "percent" | "number" | "multiplier";
  field: string;
  plannedField?: string;
  indent?: number;
  isRate?: boolean; // For metrics that don't need pro-rata calculation
  isManual?: boolean; // For manually editable fields
  manualField?: keyof ManualKpi; // Field in manual KPI data
}

interface MetricGroup {
  key: string;
  label: string;
  bgColor: string;
  metrics: MetricConfig[];
}

// Metrics matching the ATINGIMENTO section with Axioly colors - aligned with Planning table
// All absolute values use pro-rata (isRate: false), all rates/percentages use direct comparison (isRate: true)
const METRIC_GROUPS: MetricGroup[] = [
  {
    key: "receita",
    label: "RECEITA",
    bgColor: "bg-blue-600",
    metrics: [
      { key: "revenue_captured", label: "Receita Captada", type: "currency", field: "revenue_captured", plannedField: "revenue_captured", isRate: false },
      { key: "revenue", label: "Receita Faturada", type: "currency", field: "revenue", plannedField: "revenue", indent: 1, isRate: false },
      { key: "revenue_pending", label: "Receita Pendente", type: "currency", field: "revenue_pending", indent: 1, isRate: false }, // CALCULATED: captured - billed
      { key: "approval_rate", label: "% Aprovação", type: "percent", field: "approval_rate", plannedField: "approval_rate", indent: 1, isRate: true },
    ],
  },
  {
    key: "pedidos",
    label: "PEDIDOS",
    bgColor: "bg-violet-600",
    metrics: [
      { key: "orders_captured", label: "Pedidos Captados", type: "number", field: "orders_captured", plannedField: "orders_captured", isRate: false },
      { key: "orders_paid", label: "Pedidos Faturados", type: "number", field: "orders_paid", indent: 1, isRate: false },
      { key: "orders_pending", label: "Pedidos Pendentes", type: "number", field: "orders_pending", indent: 1, isRate: false }, // CALCULATED: captured - paid
      { key: "avg_ticket", label: "Ticket Médio", type: "currency", field: "avg_ticket", isRate: true },
      { key: "conv_rate", label: "Taxa Conversão", type: "percent", field: "conv_rate", isRate: true },
    ],
  },
  {
    key: "retencao",
    label: "RETENÇÃO / AQUISIÇÃO",
    bgColor: "bg-rose-600",
    metrics: [
      { key: "retention_rate", label: "% Retenção", type: "percent", field: "retention_rate", plannedField: "retention_rate", isManual: true, manualField: "retention_rate", isRate: true },
      { key: "acquisition_rate", label: "% Aquisição", type: "percent", field: "acquisition_rate", indent: 1, isRate: true },
    ],
  },
  {
    key: "investimentos",
    label: "INVESTIMENTOS",
    bgColor: "bg-amber-600",
    metrics: [
      { key: "spend", label: "Investimento Total", type: "currency", field: "spend", plannedField: "spend", isRate: false },
    ],
  },
  {
    key: "trafego",
    label: "TRÁFEGO",
    bgColor: "bg-cyan-600",
    metrics: [
      { key: "sessions", label: "Sessões Totais", type: "number", field: "sessions", plannedField: "sessions", isRate: false },
      { key: "sessions_media", label: "Mídia Paga", type: "number", field: "sessions_media", plannedField: "sessions_media", indent: 1, isRate: false },
      { key: "sessions_organic", label: "Orgânicas", type: "number", field: "sessions_organic", plannedField: "sessions_organic", indent: 1, isRate: false },
      { key: "cps_media", label: "CPS Mídia", type: "currency", field: "cps_media", plannedField: "cps_media", isRate: true },
      { key: "cps", label: "CPS Geral", type: "currency", field: "cps", isRate: true },
    ],
  },
  {
    key: "eficiencia",
    label: "EFICIÊNCIA",
    bgColor: "bg-emerald-600",
    metrics: [
      { key: "roas", label: "ROAS", type: "multiplier", field: "roas", isRate: true },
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

// Get days in a month
function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

// Get current day of month (for current month) or total days (for past months)
function getElapsedDays(year: number, month: number): number {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    // Past month - use total days
    return getDaysInMonth(year, month);
  } else if (year === currentYear && month === currentMonth) {
    // Current month - use current day
    return now.getDate();
  }
  // Future month
  return 0;
}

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

interface ProRataInfo {
  planned: number;
  proRata: number;
  daysElapsed: number;
  totalDays: number;
}

// Calculate pro-rata variance considering elapsed days
function calculateProRataVariance(
  executed: number | undefined,
  planned: number | undefined,
  daysElapsed: number,
  totalDays: number,
  isRate: boolean
): { variance: number | null; proRataInfo: ProRataInfo | null } {
  if (!executed || !planned || planned === 0 || totalDays === 0) {
    return { variance: null, proRataInfo: null };
  }

  // For rates/percentages/multipliers, compare directly (no pro-rata needed)
  if (isRate) {
    const variance = ((executed - planned) / planned) * 100;
    return { variance, proRataInfo: null };
  }

  // For absolute metrics, calculate pro-rata planned value
  const proRataFactor = daysElapsed / totalDays;
  const proRataPlanned = planned * proRataFactor;
  
  if (proRataPlanned === 0) {
    return { variance: null, proRataInfo: null };
  }

  const variance = ((executed - proRataPlanned) / proRataPlanned) * 100;
  
  return {
    variance,
    proRataInfo: {
      planned,
      proRata: proRataPlanned,
      daysElapsed,
      totalDays,
    },
  };
}

// Variance badge component with pro-rata tooltip
function VarianceBadge({ 
  variance, 
  proRataInfo,
  metricType,
}: { 
  variance: number | null;
  proRataInfo?: ProRataInfo | null;
  metricType?: string;
}) {
  if (variance === null) return null;
  
  const isPositive = variance >= 0;
  const absVariance = Math.abs(variance);
  
  const badge = (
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

  if (!proRataInfo) return badge;

  const formatProRataValue = (val: number) => {
    switch (metricType) {
      case "currency":
        return formatCurrency(val);
      case "number":
        return Math.round(val).toLocaleString("pt-BR");
      default:
        return val.toFixed(0);
    }
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="cursor-help">{badge}</span>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs max-w-[220px]">
          <div className="space-y-1">
            <p className="font-medium flex items-center gap-1">
              <Info className="h-3 w-3" /> Cálculo Pró-rata
            </p>
            <p>Meta mensal: {formatProRataValue(proRataInfo.planned)}</p>
            <p>
              Meta pró-rata ({proRataInfo.daysElapsed}/{proRataInfo.totalDays} dias):{" "}
              {formatProRataValue(proRataInfo.proRata)}
            </p>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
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
}: ExecutedDataTableProps) {
  const [expandedQuarters, setExpandedQuarters] = useState<number[]>([1]);

  const toggleQuarter = (q: number) => {
    setExpandedQuarters((prev) =>
      prev.includes(q) ? prev.filter((x) => x !== q) : [...prev, q]
    );
  };

  // Get combined value (executed + manual) for a month
  const getMonthValue = (month: number, metric: MetricConfig): number | null => {
    const executedMonthData = executedData[month];
    const manualMonthData = manualData[month];

    // For manual-only fields (only % Retenção now)
    if (metric.isManual && metric.manualField) {
      const manualValue = manualMonthData?.[metric.manualField] as number | null;
      return manualValue ?? null;
    }

    // For calculated fields based on manual data
    if (metric.key === "acquisition_rate") {
      const retention = manualMonthData?.retention_rate;
      if (retention !== undefined && retention !== null) {
        return 100 - retention;
      }
      return null;
    }

    // For revenue_captured - use directly from executed data
    if (metric.key === "revenue_captured") {
      return executedMonthData?.revenue_captured ?? null;
    }

    // For revenue_pending - calculate from captured - billed
    if (metric.key === "revenue_pending") {
      const captured = executedMonthData?.revenue_captured || 0;
      const billed = executedMonthData?.revenue || 0;
      const pending = captured - billed;
      return pending > 0 ? pending : null;
    }

    // For orders_captured - use directly from executed data
    if (metric.key === "orders_captured") {
      return executedMonthData?.orders_captured ?? null;
    }

    // For orders_pending - calculate from captured - paid
    if (metric.key === "orders_pending") {
      const captured = executedMonthData?.orders_captured || 0;
      const paid = executedMonthData?.orders_paid || 0;
      const pending = captured - paid;
      return pending > 0 ? pending : null;
    }

    // For approval_rate - use directly from executed data (already calculated in view)
    if (metric.key === "approval_rate") {
      return executedMonthData?.approval_rate ?? null;
    }

    // Standard executed data field
    if (executedMonthData && metric.field in executedMonthData) {
      return executedMonthData[metric.field as keyof typeof executedMonthData] as number ?? null;
    }

    return null;
  };

  // Get variance info for a month
  const getMonthVarianceInfo = (
    month: number,
    executedValue: number | undefined,
    plannedValue: number | undefined,
    isRate: boolean
  ) => {
    const totalDays = getDaysInMonth(year, month);
    const daysElapsed = executedData[month]?.days_with_data || getElapsedDays(year, month);
    
    return calculateProRataVariance(executedValue, plannedValue, daysElapsed, totalDays, isRate);
  };

  // Calculate quarterly totals
  const getQuarterValue = (quarter: number, metric: MetricConfig): number | null => {
    const q = QUARTERS.find((q) => q.quarter === quarter);
    if (!q) return null;

    let sum = 0;
    let count = 0;

    q.months.forEach((m) => {
      const val = getMonthValue(m, metric);
      if (val !== null && !isNaN(val)) {
        sum += val;
        count++;
      }
    });

    if (count === 0) return null;

    // For rates and multipliers, return average
    if (metric.type === "percent" || metric.type === "multiplier" || metric.isRate) {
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

  // Get quarter variance with pro-rata
  const getQuarterVarianceInfo = (
    quarter: number,
    metric: MetricConfig
  ) => {
    const q = QUARTERS.find((q) => q.quarter === quarter);
    if (!q || !metric.plannedField) return { variance: null, proRataInfo: null };

    const executedValue = getQuarterValue(quarter, metric);
    const plannedValue = getPlannedQuarterValue(quarter, metric.plannedField, metric.type);
    
    if (executedValue === null || plannedValue === null) {
      return { variance: null, proRataInfo: null };
    }

    // For rates, compare directly
    if (metric.isRate) {
      const variance = plannedValue !== 0 ? ((executedValue - plannedValue) / plannedValue) * 100 : null;
      return { variance, proRataInfo: null };
    }

    // For absolute values, calculate pro-rata based on days with data in the quarter
    let totalQuarterDays = 0;
    let elapsedQuarterDays = 0;

    q.months.forEach((m) => {
      totalQuarterDays += getDaysInMonth(year, m);
      elapsedQuarterDays += executedData[m]?.days_with_data || getElapsedDays(year, m);
    });

    return calculateProRataVariance(executedValue, plannedValue, elapsedQuarterDays, totalQuarterDays, false);
  };

  // Calculate annual totals
  const getAnnualValue = (metric: MetricConfig): number | null => {
    let sum = 0;
    let count = 0;

    for (let m = 1; m <= 12; m++) {
      const val = getMonthValue(m, metric);
      if (val !== null && !isNaN(val)) {
        sum += val;
        count++;
      }
    }

    if (count === 0) return null;

    // For rates and multipliers, return average
    if (metric.type === "percent" || metric.type === "multiplier" || metric.isRate) {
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

  // Get annual variance with pro-rata
  const getAnnualVarianceInfo = (metric: MetricConfig) => {
    if (!metric.plannedField) return { variance: null, proRataInfo: null };

    const executedValue = getAnnualValue(metric);
    const plannedValue = getAnnualPlannedValue(metric.plannedField, metric.type);
    
    if (executedValue === null || plannedValue === null) {
      return { variance: null, proRataInfo: null };
    }

    if (metric.isRate) {
      const variance = plannedValue !== 0 ? ((executedValue - plannedValue) / plannedValue) * 100 : null;
      return { variance, proRataInfo: null };
    }

    // Calculate total days and elapsed days for the year
    let totalYearDays = 0;
    let elapsedYearDays = 0;

    for (let m = 1; m <= 12; m++) {
      totalYearDays += getDaysInMonth(year, m);
      elapsedYearDays += executedData[m]?.days_with_data || getElapsedDays(year, m);
    }

    return calculateProRataVariance(executedValue, plannedValue, elapsedYearDays, totalYearDays, false);
  };

  // Get average (annual / month count)
  const getAverageValue = (metric: MetricConfig): number | null => {
    const total = getAnnualValue(metric);
    if (total === null) return null;

    // For rates and multipliers, already averaged
    if (metric.type === "percent" || metric.type === "multiplier" || metric.isRate) {
      return total;
    }

    // Count months with data
    let count = 0;
    for (let m = 1; m <= 12; m++) {
      if (getMonthValue(m, metric) !== null) {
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

  // Handle manual field update
  const handleManualUpdate = (month: number, field: keyof ManualKpi, value: number | null) => {
    if (onUpdateManualKpi) {
      onUpdateManualKpi({
        month,
        [field]: value,
      });
    }
  };

  const hasData = Object.keys(executedData).length > 0 || Object.keys(manualData).length > 0;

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
          {showVariance && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className="h-4 w-4 text-muted-foreground cursor-help" />
                </TooltipTrigger>
                <TooltipContent side="right" className="max-w-[250px]">
                  <p className="text-xs">
                    Variâncias são calculadas considerando o pró-rata de dias decorridos.
                    Passe o mouse sobre a variância para ver detalhes.
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          {onUpdateManualKpi && (
            <Badge variant="outline" className="bg-amber-500/20 border-amber-500/40 text-amber-400 text-[10px] ml-2">
              <Pencil className="h-3 w-3 mr-1" />
              Campos Editáveis
            </Badge>
          )}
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
                      className={cn(
                        "hover:bg-muted/30 border-b border-border/30",
                        metric.isManual && "bg-amber-500/5"
                      )}
                    >
                      <TableCell className={cn(
                        "sticky left-0 z-10 py-2 px-4",
                        metric.isManual ? "bg-amber-500/10" : "bg-card"
                      )}>
                        <div className={cn("flex items-center gap-2", getIndentClass(metric.indent))}>
                          {metric.indent && metric.indent > 0 && (
                            <span className="text-muted-foreground/50">↳</span>
                          )}
                          <span className="text-sm">{metric.label}</span>
                          {metric.isManual && (
                            <Pencil className="h-3 w-3 text-amber-500" />
                          )}
                        </div>
                      </TableCell>

                      {/* Quarter columns */}
                      {QUARTERS.map((q) => {
                        const quarterValue = getQuarterValue(q.quarter, metric);
                        const varianceInfo = showVariance && metric.plannedField
                          ? getQuarterVarianceInfo(q.quarter, metric)
                          : { variance: null, proRataInfo: null };

                        return (
                          <React.Fragment key={q.quarter}>
                            <TableCell className="text-center p-2 bg-muted/10">
                              <div className="flex flex-col items-center gap-0.5">
                                <span className="text-sm tabular-nums font-medium">
                                  {formatValue(quarterValue, metric.type)}
                                </span>
                                {varianceInfo.variance !== null && (
                                  <VarianceBadge 
                                    variance={varianceInfo.variance} 
                                    proRataInfo={varianceInfo.proRataInfo}
                                    metricType={metric.type}
                                  />
                                )}
                              </div>
                            </TableCell>

                            {expandedQuarters.includes(q.quarter) &&
                              q.months.map((m) => {
                                const value = getMonthValue(m, metric);
                                const plannedValue = metric.plannedField && plannedData?.[m]
                                  ? plannedData[m][metric.plannedField as keyof typeof plannedData[typeof m]] as number
                                  : null;
                                
                                const monthVarianceInfo = showVariance && metric.plannedField
                                  ? getMonthVarianceInfo(m, value ?? undefined, plannedValue ?? undefined, metric.isRate || false)
                                  : { variance: null, proRataInfo: null };

                                // Render editable cell for manual fields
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
                                        {monthVarianceInfo.variance !== null && (
                                          <VarianceBadge 
                                            variance={monthVarianceInfo.variance}
                                            proRataInfo={monthVarianceInfo.proRataInfo}
                                            metricType={metric.type}
                                          />
                                        )}
                                      </div>
                                    </TableCell>
                                  );
                                }

                                return (
                                  <TableCell key={m} className="text-center p-2">
                                    <div className="flex flex-col items-center gap-0.5">
                                      <span className="text-sm tabular-nums">
                                        {formatValue(value, metric.type)}
                                      </span>
                                      {monthVarianceInfo.variance !== null && (
                                        <VarianceBadge 
                                          variance={monthVarianceInfo.variance}
                                          proRataInfo={monthVarianceInfo.proRataInfo}
                                          metricType={metric.type}
                                        />
                                      )}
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
                            {formatValue(getAnnualValue(metric), metric.type)}
                          </span>
                          {showVariance && metric.plannedField && (() => {
                            const annualVarianceInfo = getAnnualVarianceInfo(metric);
                            return annualVarianceInfo.variance !== null && (
                              <VarianceBadge 
                                variance={annualVarianceInfo.variance}
                                proRataInfo={annualVarianceInfo.proRataInfo}
                                metricType={metric.type}
                              />
                            );
                          })()}
                        </div>
                      </TableCell>

                      {/* Average column */}
                      <TableCell className="text-center bg-emerald-500/5 p-2">
                        <span className="text-sm tabular-nums">
                          {formatValue(getAverageValue(metric), metric.type)}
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
