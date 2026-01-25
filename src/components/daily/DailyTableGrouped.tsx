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

interface WeeklyMetrics {
  roasPeriodo: number | null;
  medVendas: number | null;
  ticketMedio: number | null;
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

// Calcula métricas agregadas por semana fixa
const calculateWeeklyMetrics = (days: DailyKPI[]): Record<number, WeeklyMetrics> => {
  const weekData: Record<number, { 
    revenue: number; 
    spend: number; 
    orders: number; 
    daysWithData: number 
  }> = { 
    1: { revenue: 0, spend: 0, orders: 0, daysWithData: 0 },
    2: { revenue: 0, spend: 0, orders: 0, daysWithData: 0 },
    3: { revenue: 0, spend: 0, orders: 0, daysWithData: 0 },
    4: { revenue: 0, spend: 0, orders: 0, daysWithData: 0 } 
  };

  days.forEach((day) => {
    const dayNum = parseISO(day.date).getDate();
    const week = getFixedWeek(dayNum);
    const hasData = (day.revenue && day.revenue > 0) || (day.spend && day.spend > 0) || (day.orders_paid && day.orders_paid > 0);
    
    if (hasData) {
      weekData[week].revenue += day.revenue || 0;
      weekData[week].spend += day.spend || 0;
      weekData[week].orders += day.orders_paid || 0;
      weekData[week].daysWithData += 1;
    }
  });

  const result: Record<number, WeeklyMetrics> = {};
  
  for (let w = 1; w <= 4; w++) {
    const data = weekData[w];
    const hasAnyData = data.daysWithData > 0;
    
    result[w] = {
      roasPeriodo: hasAnyData && data.spend > 0 
        ? data.revenue / data.spend 
        : null,
      medVendas: hasAnyData 
        ? data.orders / data.daysWithData 
        : null,
      ticketMedio: hasAnyData && data.orders > 0 
        ? data.revenue / data.orders 
        : null,
    };
  }
  
  return result;
};

// Estrutura para info de semana (primeiro dia e contagem)
interface WeekInfo {
  firstDay: string;
  dayCount: number;
}

// Calcula subtotais por semana
const calculateWeeklySubtotals = (
  days: DailyKPI[],
  columnGroups: ColumnGroup[]
): Record<number, Record<string, number>> => {
  const subtotals: Record<number, Record<string, number>> = {
    1: {}, 2: {}, 3: {}, 4: {}
  };
  
  days.forEach((day) => {
    const week = getFixedWeek(parseISO(day.date).getDate());
    columnGroups.forEach((group) => {
      if (group.key !== "periodo") {
        group.columns.forEach((col) => {
          if (col.editable) {
            const val = day[col.key as keyof DailyKPI] as number || 0;
            subtotals[week][col.key] = (subtotals[week][col.key] || 0) + val;
          }
        });
      }
    });
  });
  
  // Derivar métricas calculadas para cada semana
  for (let w = 1; w <= 4; w++) {
    const derived = calculateDerivedMetrics({
      revenue: subtotals[w].revenue || 0,
      spend: subtotals[w].spend || 0,
      sessions: subtotals[w].sessions || 0,
      orders_paid: subtotals[w].orders_paid || 0,
      orders_approved: subtotals[w].orders_approved || 0,
      spend_facebook: subtotals[w].spend_facebook || 0,
      spend_google: subtotals[w].spend_google || 0,
      spend_tiktok: subtotals[w].spend_tiktok || 0,
      sessions_facebook: subtotals[w].sessions_facebook || 0,
      sessions_google: subtotals[w].sessions_google || 0,
      sessions_tiktok: subtotals[w].sessions_tiktok || 0,
    });
    // Merge only numeric derived values
    Object.entries(derived).forEach(([key, val]) => {
      if (typeof val === 'number') {
        subtotals[w][key] = val;
      }
    });
  }
  
  return subtotals;
};

// Metric descriptions for tooltips
const METRIC_DESCRIPTIONS: Record<string, string> = {
  spend: "Soma automática: Invest. Facebook + Google + TikTok",
  revenue: "Receita da integração (Wbuy) - clique para editar manualmente",
  orders_paid: "Vendas da integração (Wbuy) - clique para editar manualmente",
  conv_rate: "Taxa de conversão: (Vendas / Sessões) × 100",
  roas: "Return on Ad Spend: Receita / Investimento",
  // PERÍODO
  roas_periodo: "ROAS acumulado da semana (Receita total / Investimento total do período W1-W4)",
  med_vendas: "Média diária de vendas na semana (apenas dias com dados preenchidos)",
  ticket_medio: "Ticket médio da semana: Receita total / Total de vendas",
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
    ],
  },
  {
    key: "periodo",
    label: "PERÍODO",
    color: "bg-emerald-600",
    collapsible: true,
    columns: [
      { key: "roas_periodo", label: "ROAS", type: "multiplier", decimals: 2 },
      { key: "med_vendas", label: "Med Vendas", type: "number", decimals: 1 },
      { key: "ticket_medio", label: "Ticket Médio", type: "currency", decimals: 2 },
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

  // Calcular métricas semanais (PERÍODO)
  const weeklyMetrics = useMemo(() => calculateWeeklyMetrics(days), [days]);

  // Estrutura para saber quantos dias tem cada semana e qual é o primeiro
  const weekInfo = useMemo(() => {
    const info: Record<number, WeekInfo> = {
      1: { firstDay: "", dayCount: 0 },
      2: { firstDay: "", dayCount: 0 },
      3: { firstDay: "", dayCount: 0 },
      4: { firstDay: "", dayCount: 0 },
    };
    
    days.forEach((day) => {
      const dayNum = parseISO(day.date).getDate();
      const week = getFixedWeek(dayNum);
      if (!info[week].firstDay) {
        info[week].firstDay = day.date;
      }
      info[week].dayCount++;
    });
    
    return info;
  }, [days]);

  // Calcular subtotais por semana
  const weeklySubtotals = useMemo(
    () => calculateWeeklySubtotals(days, COLUMN_GROUPS), 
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
                {days.map((day, dayIndex) => {
                  const date = parseISO(day.date);
                  const dayNum = date.getDate();
                  const dayName = format(date, "EEE", { locale: ptBR });
                  const isWeekendDay = isWeekend(date);
                  const hasData = day.revenue > 0 || day.spend > 0;
                  const week = getFixedWeek(dayNum);
                  const isFirstDayOfWeek = weekInfo[week].firstDay === day.date;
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
                            // Lógica especial para colunas do grupo PERÍODO com rowSpan
                            if (group.key === "periodo") {
                              // Só renderiza no primeiro dia da semana
                              if (!isFirstDayOfWeek) {
                                return null; // Célula coberta pelo rowSpan
                              }
                              
                              const metrics = weeklyMetrics[week];
                              const rowCount = weekInfo[week].dayCount;
                              
                              let periodValue: number | null = null;
                              switch (col.key) {
                                case "roas_periodo": periodValue = metrics.roasPeriodo; break;
                                case "med_vendas": periodValue = metrics.medVendas; break;
                                case "ticket_medio": periodValue = metrics.ticketMedio; break;
                              }
                              
                              return (
                                <TableCell
                                  key={`${day.date}-${col.key}`}
                                  rowSpan={rowCount}
                                  className={cn(
                                    "text-center align-middle border-b-2",
                                    isCurrentWeek 
                                      ? "bg-primary/15 border-primary/40" 
                                      : "bg-emerald-500/10 border-emerald-600/30",
                                    ci === 0 && gi > 0 && "border-l border-border/50"
                                  )}
                                >
                                  <span className={cn(
                                    "tabular-nums text-sm font-medium",
                                    isCurrentWeek && "text-primary"
                                  )}>
                                    {periodValue !== null ? formatValue(periodValue, col.type, col.decimals) : "-"}
                                  </span>
                                </TableCell>
                              );
                            }

                            const isEditing = editingCell?.date === day.date && editingCell?.field === col.key;
                            const value = day[col.key as keyof DailyKPI] as number | null;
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
                              // Para o grupo PERÍODO, mostrar traço (já está no bloco mesclado)
                              if (group.key === "periodo") {
                                return (
                                  <TableCell 
                                    key={`subtotal-${week}-${col.key}`}
                                    className={cn(
                                      "text-center text-xs",
                                      ci === 0 && gi > 0 && "border-l border-border/50"
                                    )}
                                  >
                                    -
                                  </TableCell>
                                );
                              }
                              
                              const value = col.editable 
                                ? weeklySubtotals[week][col.key]
                                : weeklySubtotals[week][col.key as keyof typeof weeklySubtotals[1]];
                              
                              return (
                                <TableCell
                                  key={`subtotal-${week}-${col.key}`}
                                  className={cn(
                                    "text-center tabular-nums text-xs",
                                    ci === 0 && gi > 0 && "border-l border-border/50"
                                  )}
                                >
                                  {value !== null && value !== undefined && value > 0
                                    ? formatValue(value as number, col.type, col.decimals)
                                    : "-"}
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
