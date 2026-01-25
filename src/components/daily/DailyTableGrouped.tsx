import React, { useState, useCallback, useMemo, Fragment } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DailyKPI, calculateDerivedMetrics, DailyStats } from "@/hooks/useDailyData";
import { format, parseISO, isWeekend, getDaysInMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Loader2, ChevronDown, ChevronRight, RefreshCw, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";
import { SpendBreakdownTooltip } from "./SpendBreakdownTooltip";
import { SessionsBreakdownTooltip } from "./SessionsBreakdownTooltip";
// Columns that come from integrations but can be manually overridden
const INTEGRATION_COLUMNS = new Set(["revenue", "orders_paid"]);

// Check if a value was manually entered (different from integration default of 0)
// In a real scenario, you'd have a separate flag in the DB. For now, we show sync icon always
// and pencil icon when value exists and was likely manually edited
const isFromIntegration = (day: DailyKPI, key: string): boolean => {
  // If the integration has synced data (e.g., from Wbuy), these fields would be populated
  // For now, we assume if revenue_products exists, data came from integration
  if (key === "revenue") {
    return day.revenue > 0 && (day as any).revenue_products !== undefined;
  }
  if (key === "orders_paid") {
    return day.orders_paid > 0 && ((day as any).orders_captured > 0 || (day as any).orders_invoiced > 0);
  }
  return false;
};

interface ColumnConfig {
  key: string;
  label: string;
  type?: "currency" | "percent" | "number" | "multiplier";
  editable?: boolean;
  decimals?: number;
}

interface ColumnGroup {
  key: string;
  label: string;
  color: string;
  collapsible?: boolean;
  columns: ColumnConfig[];
}

interface WeeklySubtotalsEnhanced {
  // Volume totals
  spend: number;
  revenue: number;
  orders_paid: number;
  sessions: number;
  sessions_media: number;
  spend_facebook: number;
  spend_google: number;
  spend_tiktok: number;
  sessions_facebook: number;
  sessions_google: number;
  sessions_tiktok: number;
  // Averages (based on daysWithData)
  spend_avg: number;
  revenue_avg: number;
  orders_avg: number;
  sessions_avg: number;
  sessions_media_avg: number;
  spend_facebook_avg: number;
  spend_google_avg: number;
  spend_tiktok_avg: number;
  sessions_facebook_avg: number;
  sessions_google_avg: number;
  sessions_tiktok_avg: number;
  // Weighted averages (calculated)
  conv_rate: number | null;
  roas: number | null;
  ticket: number | null;
  cps: number | null;
  cps_media: number | null;
  cps_facebook: number | null;
  cps_google: number | null;
  cps_tiktok: number | null;
  pct_sessions_media: number | null;
  // Meta
  daysWithData: number;
}

// Determina a semana fixa (W1-W4) baseado no dia do mês
const getFixedWeek = (dayOfMonth: number): 1 | 2 | 3 | 4 => {
  if (dayOfMonth <= 7) return 1;
  if (dayOfMonth <= 15) return 2;
  if (dayOfMonth <= 23) return 3;
  return 4;
};

// Verifica se um dia é o último de sua semana fixa
const isLastDayOfWeek = (dayOfMonth: number, daysInMonth: number): boolean => {
  if (dayOfMonth === 7) return true;   // Fim W1
  if (dayOfMonth === 15) return true;  // Fim W2
  if (dayOfMonth === 23) return true;  // Fim W3
  if (dayOfMonth === daysInMonth) return true; // Fim W4
  return false;
};

// Calcula subtotais enriquecidos por semana fixa (com totais e médias)
const calculateEnhancedWeeklySubtotals = (days: DailyKPI[]): Record<number, WeeklySubtotalsEnhanced> => {
  const weekData: Record<number, {
    spend: number;
    revenue: number;
    orders_paid: number;
    sessions: number;
    sessions_media: number;
    spend_facebook: number;
    spend_google: number;
    spend_tiktok: number;
    sessions_facebook: number;
    sessions_google: number;
    sessions_tiktok: number;
    daysWithData: number;
  }> = {
    1: { spend: 0, revenue: 0, orders_paid: 0, sessions: 0, sessions_media: 0, spend_facebook: 0, spend_google: 0, spend_tiktok: 0, sessions_facebook: 0, sessions_google: 0, sessions_tiktok: 0, daysWithData: 0 },
    2: { spend: 0, revenue: 0, orders_paid: 0, sessions: 0, sessions_media: 0, spend_facebook: 0, spend_google: 0, spend_tiktok: 0, sessions_facebook: 0, sessions_google: 0, sessions_tiktok: 0, daysWithData: 0 },
    3: { spend: 0, revenue: 0, orders_paid: 0, sessions: 0, sessions_media: 0, spend_facebook: 0, spend_google: 0, spend_tiktok: 0, sessions_facebook: 0, sessions_google: 0, sessions_tiktok: 0, daysWithData: 0 },
    4: { spend: 0, revenue: 0, orders_paid: 0, sessions: 0, sessions_media: 0, spend_facebook: 0, spend_google: 0, spend_tiktok: 0, sessions_facebook: 0, sessions_google: 0, sessions_tiktok: 0, daysWithData: 0 },
  };

  days.forEach((day) => {
    const dayNum = parseISO(day.date).getDate();
    const week = getFixedWeek(dayNum);
    const hasData = (day.revenue && day.revenue > 0) || (day.spend && day.spend > 0) || (day.orders_paid && day.orders_paid > 0);
    
    const w = weekData[week];
    w.spend += day.spend || 0;
    w.revenue += day.revenue || 0;
    w.orders_paid += day.orders_paid || 0;
    w.sessions += day.sessions || 0;
    w.sessions_media += day.sessions_media || 0;
    w.spend_facebook += day.spend_facebook || 0;
    w.spend_google += day.spend_google || 0;
    w.spend_tiktok += day.spend_tiktok || 0;
    w.sessions_facebook += day.sessions_facebook || 0;
    w.sessions_google += day.sessions_google || 0;
    w.sessions_tiktok += day.sessions_tiktok || 0;
    
    if (hasData) {
      w.daysWithData += 1;
    }
  });

  const result: Record<number, WeeklySubtotalsEnhanced> = {};
  
  for (let w = 1; w <= 4; w++) {
    const data = weekData[w];
    const d = data.daysWithData || 1; // Avoid division by zero
    
    result[w] = {
      // Volume totals
      spend: data.spend,
      revenue: data.revenue,
      orders_paid: data.orders_paid,
      sessions: data.sessions,
      sessions_media: data.sessions_media,
      spend_facebook: data.spend_facebook,
      spend_google: data.spend_google,
      spend_tiktok: data.spend_tiktok,
      sessions_facebook: data.sessions_facebook,
      sessions_google: data.sessions_google,
      sessions_tiktok: data.sessions_tiktok,
      // Averages
      spend_avg: data.spend / d,
      revenue_avg: data.revenue / d,
      orders_avg: data.orders_paid / d,
      sessions_avg: data.sessions / d,
      sessions_media_avg: data.sessions_media / d,
      spend_facebook_avg: data.spend_facebook / d,
      spend_google_avg: data.spend_google / d,
      spend_tiktok_avg: data.spend_tiktok / d,
      sessions_facebook_avg: data.sessions_facebook / d,
      sessions_google_avg: data.sessions_google / d,
      sessions_tiktok_avg: data.sessions_tiktok / d,
      // Weighted averages (calculated from totals)
      conv_rate: data.sessions > 0 ? (data.orders_paid / data.sessions) * 100 : null,
      roas: data.spend > 0 ? data.revenue / data.spend : null,
      ticket: data.orders_paid > 0 ? data.revenue / data.orders_paid : null,
      cps: data.sessions > 0 ? data.spend / data.sessions : null,
      cps_media: data.sessions_media > 0 ? (data.spend_facebook + data.spend_google + data.spend_tiktok) / data.sessions_media : null,
      cps_facebook: data.sessions_facebook > 0 ? data.spend_facebook / data.sessions_facebook : null,
      cps_google: data.sessions_google > 0 ? data.spend_google / data.sessions_google : null,
      cps_tiktok: data.sessions_tiktok > 0 ? data.spend_tiktok / data.sessions_tiktok : null,
      pct_sessions_media: data.sessions > 0 ? (data.sessions_media / data.sessions) * 100 : null,
      // Meta
      daysWithData: data.daysWithData,
    };
  }
  
  return result;
};


// Define which columns show "Total + Avg" format in subtotals
const VOLUME_COLUMNS = new Set([
  "spend", "revenue", "orders_paid", "sessions", "sessions_media",
  "spend_facebook", "spend_google", "spend_tiktok",
  "sessions_facebook", "sessions_google", "sessions_tiktok"
]);

// Map column keys to their average key in WeeklySubtotalsEnhanced
const AVG_COLUMN_MAP: Record<string, keyof WeeklySubtotalsEnhanced> = {
  spend: "spend_avg",
  revenue: "revenue_avg",
  orders_paid: "orders_avg",
  sessions: "sessions_avg",
  sessions_media: "sessions_media_avg",
  spend_facebook: "spend_facebook_avg",
  spend_google: "spend_google_avg",
  spend_tiktok: "spend_tiktok_avg",
  sessions_facebook: "sessions_facebook_avg",
  sessions_google: "sessions_google_avg",
  sessions_tiktok: "sessions_tiktok_avg",
};

// Metric descriptions for tooltips
const METRIC_DESCRIPTIONS: Record<string, string> = {
  spend: "Soma automática: Invest. Facebook + Google + TikTok",
  revenue: "Receita da integração (Wbuy) - clique para editar manualmente",
  orders_paid: "Vendas da integração (Wbuy) - clique para editar manualmente",
  conv_rate: "Taxa de conversão: (Vendas / Sessões) × 100",
  roas: "Return on Ad Spend: Receita / Investimento",
  ticket: "Ticket médio diário: Receita / Vendas do dia",
  // SESSÕES
  sessions: "Total de sessões no site (todas as fontes)",
  cps: "Custo por Sessão: Investimento Total / Sessões Totais",
  sessions_media: "Sessões originadas de mídia paga (Facebook + Google + TikTok)",
  cps_media: "CPS considerando apenas sessões de mídia paga",
  pct_sessions_media: "Percentual de sessões vindas de mídia paga",
  spend_facebook: "Investimento em anúncios do Facebook/Instagram",
  sessions_facebook: "Sessões atribuídas ao Facebook Ads (via GA4)",
  cps_facebook: "Custo por Sessão do Facebook: Invest. FB / Sessões FB",
  spend_google: "Investimento em anúncios do Google Ads",
  sessions_google: "Sessões atribuídas ao Google Ads (via GA4)",
  cps_google: "Custo por Sessão do Google: Invest. Google / Sessões Google",
  spend_tiktok: "Investimento em anúncios do TikTok Ads",
  sessions_tiktok: "Sessões atribuídas ao TikTok Ads (via GA4)",
  cps_tiktok: "Custo por Sessão do TikTok: Invest. TikTok / Sessões TikTok",
};

const COLUMN_GROUPS: ColumnGroup[] = [
  {
    key: "geral",
    label: "GERAL",
    color: "bg-blue-600",
    collapsible: false,
    columns: [
      // spend is now auto-calculated (FB + Google), not editable directly
      { key: "spend", label: "Invest.", type: "currency", editable: false, decimals: 2 },
      // revenue and orders_paid come from integration but can be manually overridden
      { key: "revenue", label: "Receita", type: "currency", editable: true, decimals: 2 },
      { key: "orders_paid", label: "Vendas", type: "number", editable: true, decimals: 0 },
      { key: "conv_rate", label: "Conv%", type: "percent", decimals: 2 },
      { key: "roas", label: "ROAS", type: "multiplier", decimals: 2 },
      { key: "ticket", label: "Ticket", type: "currency", decimals: 2 },
    ],
  },
  {
    key: "sessoes",
    label: "SESSÕES",
    color: "bg-cyan-600",
    collapsible: true,
    columns: [
      { key: "sessions", label: "Total", type: "number", editable: true, decimals: 0 },
      { key: "cps", label: "CPS", type: "currency", decimals: 2 },
      { key: "sessions_media", label: "Mídia", type: "number", decimals: 0 },
      { key: "cps_media", label: "CPS Mídia", type: "currency", decimals: 2 },
      { key: "pct_sessions_media", label: "%Mídia", type: "percent", decimals: 2 },
    ],
  },
  {
    key: "facebook",
    label: "FACEBOOK",
    color: "bg-violet-600",
    collapsible: true,
    columns: [
      { key: "spend_facebook", label: "Invest.", type: "currency", editable: true, decimals: 2 },
      { key: "sessions_facebook", label: "Sessões", type: "number", editable: true, decimals: 0 },
      { key: "cps_facebook", label: "CPS", type: "currency", decimals: 2 },
    ],
  },
  {
    key: "google",
    label: "GOOGLE",
    color: "bg-amber-600",
    collapsible: true,
    columns: [
      { key: "spend_google", label: "Invest.", type: "currency", editable: true, decimals: 2 },
      { key: "sessions_google", label: "Sessões", type: "number", editable: true, decimals: 0 },
      { key: "cps_google", label: "CPS", type: "currency", decimals: 2 },
    ],
  },
  {
    key: "tiktok",
    label: "TIKTOK",
    color: "bg-pink-600",
    collapsible: true,
    columns: [
      { key: "spend_tiktok", label: "Invest.", type: "currency", editable: true, decimals: 2 },
      { key: "sessions_tiktok", label: "Sessões", type: "number", editable: true, decimals: 0 },
      { key: "cps_tiktok", label: "CPS", type: "currency", decimals: 2 },
    ],
  },
];

interface DailyTableGroupedProps {
  days: DailyKPI[];
  stats: Record<string, DailyStats>;
  onSave: (data: Partial<DailyKPI>) => void;
  isSaving: boolean;
  isLoading: boolean;
}

export function DailyTableGrouped({ days, stats, onSave, isSaving, isLoading }: DailyTableGroupedProps) {
  const [editingCell, setEditingCell] = useState<{ date: string; field: string } | null>(null);
  const [editValue, setEditValue] = useState("");
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [showAllStats, setShowAllStats] = useState(false);

  // Calcular subtotais enriquecidos por semana
  const weeklySubtotals = useMemo(
    () => calculateEnhancedWeeklySubtotals(days), 
    [days]
  );

  // Número de dias no mês (para detectar último dia)
  const daysInMonth = useMemo(() => {
    if (days.length === 0) return 31;
    const firstDate = parseISO(days[0].date);
    return getDaysInMonth(firstDate);
  }, [days]);

  const toggleGroup = (groupKey: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) {
        next.delete(groupKey);
      } else {
        next.add(groupKey);
      }
      return next;
    });
  };

  const handleStartEdit = (date: string, field: string, currentValue: number) => {
    setEditingCell({ date, field });
    setEditValue(currentValue?.toString() || "");
  };

  const handleEndEdit = useCallback(
    (day: DailyKPI) => {
      if (!editingCell) return;

      const numValue = parseFloat(editValue.replace(",", ".")) || 0;
      const updatedData = {
        ...day,
        [editingCell.field]: numValue,
      };

      onSave(updatedData);
      setEditingCell(null);
      setEditValue("");
    },
    [editingCell, editValue, onSave]
  );

  const handleKeyDown = (e: React.KeyboardEvent, day: DailyKPI) => {
    if (e.key === "Enter") {
      handleEndEdit(day);
    } else if (e.key === "Escape") {
      setEditingCell(null);
      setEditValue("");
    }
  };

  const formatValue = (value: number | null, type?: string, decimals = 0): string => {
    if (value === null || value === undefined) return "-";

    // Axioly standard: 
    // - Currency (R$): 2 decimals
    // - Percent (%): 2 decimals
    // - Multiplier (x): 2 decimals
    // - Number/quantity: 0 decimals
    switch (type) {
      case "currency":
        return `R$ ${value.toLocaleString("pt-BR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`;
      case "percent":
        return `${value.toLocaleString("pt-BR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}%`;
      case "multiplier":
        return `${value.toLocaleString("pt-BR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}x`;
      case "number":
      default:
        // Use decimals param for numbers (e.g., med_vendas uses 1 decimal)
        const numDecimals = decimals ?? 0;
        return value.toLocaleString("pt-BR", {
          minimumFractionDigits: numDecimals,
          maximumFractionDigits: numDecimals,
        });
    }
  };

  // Get visible groups and columns
  const getVisibleGroups = () => {
    return COLUMN_GROUPS.map((group) => ({
      ...group,
      visibleColumns: collapsedGroups.has(group.key) ? [] : group.columns,
    }));
  };

  const visibleGroups = getVisibleGroups();

  // Calculate totals
  const totals = days.reduce(
    (acc, day) => {
      COLUMN_GROUPS.forEach((group) => {
        group.columns.forEach((col) => {
          const val = day[col.key as keyof DailyKPI];
          if (typeof val === "number" && col.editable) {
            acc[col.key] = (acc[col.key] || 0) + val;
          }
        });
      });
      return acc;
    },
    {} as Record<string, number>
  );

  // Derive calculated totals
  const totalsDerived = calculateDerivedMetrics({
    revenue: totals.revenue || 0,
    spend: totals.spend || 0,
    sessions: totals.sessions || 0,
    orders_paid: totals.orders_paid || 0,
    orders_approved: totals.orders_approved || 0,
    spend_facebook: totals.spend_facebook || 0,
    spend_google: totals.spend_google || 0,
    spend_tiktok: totals.spend_tiktok || 0,
    sessions_facebook: totals.sessions_facebook || 0,
    sessions_google: totals.sessions_google || 0,
    sessions_tiktok: totals.sessions_tiktok || 0,
  });

  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Dados Diários</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <TooltipProvider delayDuration={200}>
            <Table>
              <TableHeader>
                {/* Group Headers */}
                <TableRow className="border-b-0">
                  <TableHead className="w-16 sticky left-0 bg-background z-20" rowSpan={2}>
                    Dia
                  </TableHead>
                  {visibleGroups.map((group) => {
                    const isCollapsed = collapsedGroups.has(group.key);
                    const colSpan = isCollapsed ? 1 : group.columns.length;

                    return (
                      <TableHead
                        key={group.key}
                        colSpan={colSpan}
                        className={cn(
                          "text-center text-white text-xs font-bold uppercase tracking-wider border-l border-white/20",
                          group.color,
                          group.collapsible && "cursor-pointer select-none hover:brightness-110 transition-all"
                        )}
                        onClick={group.collapsible ? () => toggleGroup(group.key) : undefined}
                      >
                        <div className="flex items-center justify-center gap-1">
                          {group.collapsible && (
                            isCollapsed ? (
                              <ChevronRight className="h-3 w-3" />
                            ) : (
                              <ChevronDown className="h-3 w-3" />
                            )
                          )}
                          {group.label}
                        </div>
                      </TableHead>
                    );
                  })}
                </TableRow>

                {/* Column Headers */}
                <TableRow>
                  {visibleGroups.map((group, gi) =>
                    group.visibleColumns.map((col, ci) => (
                      <TableHead
                        key={`${group.key}-${col.key}`}
                        className={cn(
                          "text-center text-xs min-w-[70px] text-foreground/80 font-medium",
                          ci === 0 && gi > 0 && "border-l border-border/50"
                        )}
                      >
                        <Tooltip>
                          <TooltipTrigger className="cursor-help underline decoration-dotted underline-offset-2 decoration-foreground/30">
                            {col.label}
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-[200px]">
                            <p className="text-xs">{METRIC_DESCRIPTIONS[col.key] || col.label}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TableHead>
                    ))
                  )}
                </TableRow>

                {/* Stats Rows - Média always visible */}
                <TableRow className="bg-muted/30">
                  <TableCell className="sticky left-0 bg-inherit z-10">
                    <button
                      onClick={() => setShowAllStats(!showAllStats)}
                      className="flex items-center gap-1 font-medium text-xs hover:text-foreground transition-colors"
                    >
                      {showAllStats ? (
                        <ChevronDown className="h-3 w-3" />
                      ) : (
                        <ChevronRight className="h-3 w-3" />
                      )}
                      Média
                    </button>
                  </TableCell>
                  {visibleGroups.map((group, gi) =>
                    group.visibleColumns.map((col, ci) => {
                      const statData = stats[col.key];
                      const value = statData?.avg ?? null;
                      return (
                        <TableCell
                          key={`stat-avg-${col.key}`}
                          className={cn(
                            "text-center tabular-nums text-xs text-muted-foreground",
                            ci === 0 && gi > 0 && "border-l border-border/50"
                          )}
                        >
                          {value !== null && value > 0 ? formatValue(value, col.type, col.decimals) : "-"}
                        </TableCell>
                      );
                    })
                  )}
                </TableRow>

                {/* Max and Min rows - collapsible */}
                {showAllStats && (
                  <>
                    <TableRow className="bg-muted/20">
                      <TableCell className="sticky left-0 bg-inherit z-10 font-medium text-xs pl-6">
                        Máx
                      </TableCell>
                      {visibleGroups.map((group, gi) =>
                        group.visibleColumns.map((col, ci) => {
                          const statData = stats[col.key];
                          const value = statData?.max ?? null;
                          return (
                            <TableCell
                              key={`stat-max-${col.key}`}
                              className={cn(
                                "text-center tabular-nums text-xs text-muted-foreground",
                                ci === 0 && gi > 0 && "border-l border-border/50"
                              )}
                            >
                              {value !== null && value > 0 ? formatValue(value, col.type, col.decimals) : "-"}
                            </TableCell>
                          );
                        })
                      )}
                    </TableRow>
                    <TableRow className="bg-muted/20">
                      <TableCell className="sticky left-0 bg-inherit z-10 font-medium text-xs pl-6">
                        Mín
                      </TableCell>
                      {visibleGroups.map((group, gi) =>
                        group.visibleColumns.map((col, ci) => {
                          const statData = stats[col.key];
                          const value = statData?.min ?? null;
                          return (
                            <TableCell
                              key={`stat-min-${col.key}`}
                              className={cn(
                                "text-center tabular-nums text-xs text-muted-foreground",
                                ci === 0 && gi > 0 && "border-l border-border/50"
                              )}
                            >
                              {value !== null && value > 0 ? formatValue(value, col.type, col.decimals) : "-"}
                            </TableCell>
                          );
                        })
                      )}
                    </TableRow>
                  </>
                )}
              </TableHeader>
              <TableBody>
                {days.map((day) => {
                  const date = parseISO(day.date);
                  const dayNum = date.getDate();
                  const dayName = format(date, "EEE", { locale: ptBR });
                  const isWeekendDay = isWeekend(date);
                  const hasData = day.revenue > 0 || day.spend > 0;
                  const week = getFixedWeek(dayNum);
                  const isLastDay = isLastDayOfWeek(dayNum, daysInMonth);
                  
                  // Detectar semana atual
                  const today = new Date();
                  const currentDayOfMonth = today.getDate();
                  const currentMonth = today.getMonth();
                  const currentYear = today.getFullYear();
                  const dayMonth = date.getMonth();
                  const dayYear = date.getFullYear();
                  const currentWeek = getFixedWeek(currentDayOfMonth);
                  const isCurrentWeek = week === currentWeek && dayMonth === currentMonth && dayYear === currentYear;

                  return (
                    <Fragment key={day.date}>
                      <TableRow
                        className={cn(
                          "h-8",
                          isWeekendDay && "bg-muted/20", 
                          !hasData && "bg-muted/5",
                          isCurrentWeek && "bg-primary/5 hover:bg-primary/10",
                          isLastDay && "border-b-2 border-emerald-600/40"
                        )}
                      >
                        <TableCell className="font-medium sticky left-0 bg-background z-10">
                          <div className="flex flex-col">
                            <span className="text-sm">{dayNum}</span>
                            <span className="text-xs text-muted-foreground capitalize">{dayName}</span>
                          </div>
                        </TableCell>

                        {visibleGroups.map((group, gi) =>
                          group.visibleColumns.map((col, ci) => {
                            const isEditing = editingCell?.date === day.date && editingCell?.field === col.key;
                            // For ticket column, calculate from day's data
                            const value = col.key === "ticket"
                              ? (day.orders_paid && day.orders_paid > 0 ? day.revenue / day.orders_paid : null)
                              : day[col.key as keyof DailyKPI] as number | null;
                            const isEditable = col.editable;

                            return (
                              <TableCell
                                key={`${day.date}-${col.key}`}
                                className={cn(
                                  "text-center px-1 py-0.5",
                                  ci === 0 && gi > 0 && "border-l border-border/50",
                                  isEditable && "bg-amber-500/5 hover:bg-amber-500/10"
                                )}
                              >
                                {isEditing ? (
                                  <Input
                                    type="text"
                                    inputMode="decimal"
                                    value={editValue}
                                    onChange={(e) => setEditValue(e.target.value)}
                                    onBlur={() => handleEndEdit(day)}
                                    onKeyDown={(e) => handleKeyDown(e, day)}
                                    className="h-6 text-center w-20 mx-auto text-sm"
                                    autoFocus
                                  />
                                ) : col.key === "sessions" && isEditable ? (
                                  // Special rendering for sessions: editable with breakdown tooltip
                                  <SessionsBreakdownTooltip
                                    sessionsTotal={value || 0}
                                    sessionsFacebook={(day as any).sessions_facebook || 0}
                                    sessionsGoogle={(day as any).sessions_google || 0}
                                    sessionsTiktok={(day as any).sessions_tiktok || 0}
                                    sessionsOrganic={(day as any).sessions_organic || 0}
                                  >
                                    <button
                                      onClick={() => handleStartEdit(day.date, col.key, value || 0)}
                                      className="w-full min-w-[60px] flex items-center justify-center gap-1 hover:bg-amber-500/20 px-1 py-0.5 rounded transition-colors"
                                    >
                                      <span className="tabular-nums text-sm">
                                        {value && value > 0 ? formatValue(value, col.type, col.decimals) : "-"}
                                      </span>
                                    </button>
                                  </SessionsBreakdownTooltip>
                                ) : isEditable ? (
                                  <button
                                    onClick={() => handleStartEdit(day.date, col.key, value || 0)}
                                    className="w-full min-w-[60px] flex items-center justify-center gap-1 hover:bg-amber-500/20 px-1 py-0.5 rounded transition-colors"
                                  >
                                    {/* Sync indicator for integration columns - left aligned */}
                                    {INTEGRATION_COLUMNS.has(col.key) && value && value > 0 && (
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <span className="flex-shrink-0 opacity-50 hover:opacity-80 transition-opacity">
                                            {isFromIntegration(day, col.key) ? (
                                              <RefreshCw className="h-3 w-3 text-emerald-500" />
                                            ) : (
                                              <Pencil className="h-3 w-3 text-amber-500" />
                                            )}
                                          </span>
                                        </TooltipTrigger>
                                        <TooltipContent side="left" className="text-xs">
                                          {isFromIntegration(day, col.key) 
                                            ? "Dados da integração (clique para editar)" 
                                            : "Editado manualmente"}
                                        </TooltipContent>
                                      </Tooltip>
                                    )}
                                    <span className="tabular-nums text-sm">
                                      {value && value > 0 ? formatValue(value, col.type, col.decimals) : "-"}
                                    </span>
                                  </button>
                                ) : col.key === "spend" ? (
                                  // Special rendering for spend with breakdown tooltip
                                  <SpendBreakdownTooltip
                                    spendTotal={value || 0}
                                    spendFacebook={(day as any).spend_facebook || 0}
                                    spendGoogle={(day as any).spend_google || 0}
                                    spendTiktok={(day as any).spend_tiktok || 0}
                                  >
                                    <span className="tabular-nums text-sm text-muted-foreground cursor-help hover:text-foreground transition-colors">
                                      {value !== null && value !== undefined && value > 0
                                        ? formatValue(value, col.type, col.decimals)
                                        : "-"}
                                    </span>
                                  </SpendBreakdownTooltip>
                                ) : col.key === "sessions" ? (
                                  // Special rendering for sessions with breakdown tooltip
                                  <SessionsBreakdownTooltip
                                    sessionsTotal={value || 0}
                                    sessionsFacebook={(day as any).sessions_facebook || 0}
                                    sessionsGoogle={(day as any).sessions_google || 0}
                                    sessionsTiktok={(day as any).sessions_tiktok || 0}
                                    sessionsOrganic={(day as any).sessions_organic || 0}
                                  >
                                    <span className="tabular-nums text-sm text-muted-foreground cursor-help hover:text-foreground transition-colors">
                                      {value !== null && value !== undefined && value > 0
                                        ? formatValue(value, col.type, col.decimals)
                                        : "-"}
                                    </span>
                                  </SessionsBreakdownTooltip>
                                ) : (
                                  <span className="tabular-nums text-sm text-muted-foreground">
                                    {value !== null && value !== undefined
                                      ? formatValue(value, col.type, col.decimals)
                                      : "-"}
                                  </span>
                                )}
                              </TableCell>
                            );
                          })
                        )}
                      </TableRow>

                      {/* Linha de SUBTOTAL após o último dia de cada semana */}
                      {isLastDay && (
                        <TableRow className="bg-emerald-500/10 font-semibold border-b-2 border-emerald-600/50">
                          <TableCell className="sticky left-0 bg-emerald-500/10 z-10 text-xs font-bold">
                            SUBTOTAL W{week}
                          </TableCell>
                          {visibleGroups.map((group, gi) =>
                            group.visibleColumns.map((col, ci) => {
                              const weekData = weeklySubtotals[week];
                              const isVolumeColumn = VOLUME_COLUMNS.has(col.key);
                              const value = weekData[col.key as keyof WeeklySubtotalsEnhanced] as number | null;
                              const avgKey = AVG_COLUMN_MAP[col.key];
                              const avgValue = avgKey ? weekData[avgKey] as number | null : null;
                              
                              return (
                                <TableCell
                                  key={`subtotal-${week}-${col.key}`}
                                  className={cn(
                                    "text-center tabular-nums py-1",
                                    ci === 0 && gi > 0 && "border-l border-border/50"
                                  )}
                                >
                                  {value !== null && value !== undefined && (value > 0 || !isVolumeColumn) ? (
                                    isVolumeColumn ? (
                                      <div className="flex flex-col items-center leading-tight">
                                        <span className="text-xs font-semibold">
                                          {formatValue(value, col.type, col.decimals)}
                                        </span>
                                        {avgValue !== null && avgValue > 0 && (
                                          <span className="text-[10px] text-muted-foreground font-normal">
                                            avg {formatValue(avgValue, col.type, col.decimals)}
                                          </span>
                                        )}
                                      </div>
                                    ) : (
                                      <span className="text-xs font-semibold">
                                        {formatValue(value, col.type, col.decimals)}
                                      </span>
                                    )
                                  ) : "-"}
                                </TableCell>
                              );
                            })
                          )}
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}

                {/* Totals Row */}
                <TableRow className="border-t-2 font-bold bg-muted/30">
                  <TableCell className="sticky left-0 bg-muted/30 z-10">TOTAL</TableCell>
                  {visibleGroups.map((group, gi) =>
                    group.visibleColumns.map((col, ci) => {
                      const value = col.editable
                        ? totals[col.key]
                        : totalsDerived[col.key as keyof typeof totalsDerived];
                      return (
                        <TableCell
                          key={`total-${col.key}`}
                          className={cn(
                            "text-center tabular-nums text-sm",
                            ci === 0 && gi > 0 && "border-l border-border/50"
                          )}
                        >
                          {value !== null && value !== undefined
                            ? formatValue(value as number, col.type, col.decimals)
                            : "-"}
                        </TableCell>
                      );
                    })
                  )}
                </TableRow>
              </TableBody>
            </Table>
          </TooltipProvider>
        </div>

        {isSaving && (
          <div className="flex items-center justify-center py-2 text-sm text-muted-foreground border-t">
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
            Salvando...
          </div>
        )}
      </CardContent>
    </Card>
  );
}
