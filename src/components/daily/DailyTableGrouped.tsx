import React, { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { DailyKPI, calculateDerivedMetrics, DailyStats } from "@/hooks/useDailyData";
import { format, parseISO, isWeekend } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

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
  columns: ColumnConfig[];
}

const COLUMN_GROUPS: ColumnGroup[] = [
  {
    key: "geral",
    label: "GERAL",
    color: "bg-blue-600",
    columns: [
      { key: "spend", label: "Invest.", type: "currency", editable: true },
      { key: "revenue", label: "Receita", type: "currency", editable: true },
      { key: "orders_paid", label: "Vendas", editable: true },
      { key: "conv_rate", label: "Conv%", type: "percent", decimals: 2 },
      { key: "roas", label: "ROAS", type: "multiplier", decimals: 2 },
    ],
  },
  {
    key: "sessoes",
    label: "SESSÕES",
    color: "bg-cyan-600",
    columns: [
      { key: "sessions", label: "Total", editable: true },
      { key: "cps", label: "CPS", type: "currency", decimals: 2 },
      { key: "sessions_media", label: "Mídia" },
      { key: "cps_media", label: "CPS Mídia", type: "currency", decimals: 2 },
      { key: "pct_sessions_media", label: "%Mídia", type: "percent", decimals: 1 },
    ],
  },
  {
    key: "facebook",
    label: "FACEBOOK",
    color: "bg-violet-600",
    columns: [
      { key: "spend_facebook", label: "Invest.", type: "currency", editable: true },
      { key: "sessions_facebook", label: "Sessões", editable: true },
      { key: "cps_facebook", label: "CPS", type: "currency", decimals: 2 },
    ],
  },
  {
    key: "google",
    label: "GOOGLE",
    color: "bg-amber-600",
    columns: [
      { key: "spend_google", label: "Invest.", type: "currency", editable: true },
      { key: "sessions_google", label: "Sessões", editable: true },
      { key: "cps_google", label: "CPS", type: "currency", decimals: 2 },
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
    
    switch (type) {
      case "currency":
        return `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
      case "percent":
        return `${value.toFixed(decimals)}%`;
      case "multiplier":
        return `${value.toFixed(decimals)}x`;
      default:
        return value.toLocaleString("pt-BR");
    }
  };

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
    sessions_facebook: totals.sessions_facebook || 0,
    sessions_google: totals.sessions_google || 0,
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

  const allColumns = COLUMN_GROUPS.flatMap((g) => g.columns);

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Dados Diários</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              {/* Group Headers */}
              <TableRow className="border-b-0">
                <TableHead className="w-16 sticky left-0 bg-background z-20" rowSpan={2}>
                  Dia
                </TableHead>
                {COLUMN_GROUPS.map((group) => (
                  <TableHead
                    key={group.key}
                    colSpan={group.columns.length}
                    className={cn(
                      "text-center text-white text-xs font-bold uppercase tracking-wider border-l border-white/20",
                      group.color
                    )}
                  >
                    {group.label}
                  </TableHead>
                ))}
              </TableRow>
              {/* Column Headers */}
              <TableRow>
                {COLUMN_GROUPS.map((group, gi) =>
                  group.columns.map((col, ci) => (
                    <TableHead
                      key={`${group.key}-${col.key}`}
                      className={cn(
                        "text-center text-xs min-w-[70px] text-foreground/80 font-medium",
                        ci === 0 && gi > 0 && "border-l border-border/50"
                      )}
                    >
                      {col.label}
                    </TableHead>
                  ))
                )}
              </TableRow>
              
              {/* Stats Rows */}
              {[
                { key: "avg", label: "Média", className: "bg-muted/30" },
                { key: "max", label: "Máx", className: "bg-muted/20" },
                { key: "min", label: "Mín", className: "bg-muted/20" },
              ].map((stat) => (
                <TableRow key={stat.key} className={stat.className}>
                  <TableCell className="sticky left-0 bg-inherit z-10 font-medium text-xs">
                    {stat.label}
                  </TableCell>
                  {COLUMN_GROUPS.map((group, gi) =>
                    group.columns.map((col, ci) => {
                      const statData = stats[col.key];
                      const value = statData ? statData[stat.key as keyof DailyStats] : null;
                      return (
                        <TableCell
                          key={`stat-${stat.key}-${col.key}`}
                          className={cn(
                            "text-center tabular-nums text-xs text-muted-foreground",
                            ci === 0 && gi > 0 && "border-l border-border/50"
                          )}
                        >
                          {value !== null && value !== undefined && value > 0
                            ? formatValue(value, col.type, col.decimals)
                            : "-"}
                        </TableCell>
                      );
                    })
                  )}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {days.map((day) => {
                const date = parseISO(day.date);
                const dayNum = date.getDate();
                const dayName = format(date, "EEE", { locale: ptBR });
                const isWeekendDay = isWeekend(date);
                const hasData = day.revenue > 0 || day.spend > 0;

                return (
                  <TableRow
                    key={day.date}
                    className={cn(
                      isWeekendDay && "bg-muted/20",
                      !hasData && "bg-muted/5"
                    )}
                  >
                    <TableCell className="font-medium sticky left-0 bg-background z-10">
                      <div className="flex flex-col">
                        <span className="text-sm">{dayNum}</span>
                        <span className="text-xs text-muted-foreground capitalize">{dayName}</span>
                      </div>
                    </TableCell>

                    {COLUMN_GROUPS.map((group, gi) =>
                      group.columns.map((col, ci) => {
                        const isEditing = editingCell?.date === day.date && editingCell?.field === col.key;
                        const value = day[col.key as keyof DailyKPI] as number | null;
                        const isEditable = col.editable;

                        return (
                          <TableCell
                            key={`${day.date}-${col.key}`}
                            className={cn(
                              "text-center p-1",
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
                                className="h-7 text-center w-20 mx-auto"
                                autoFocus
                              />
                            ) : isEditable ? (
                              <button
                                onClick={() => handleStartEdit(day.date, col.key, value || 0)}
                                className="w-full text-center hover:bg-amber-500/20 px-1 py-0.5 rounded transition-colors tabular-nums text-sm"
                              >
                                {value && value > 0 ? formatValue(value, col.type, col.decimals) : "-"}
                              </button>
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
                );
              })}

              {/* Totals Row */}
              <TableRow className="border-t-2 font-bold bg-muted/30">
                <TableCell className="sticky left-0 bg-muted/30 z-10">TOTAL</TableCell>
                {COLUMN_GROUPS.map((group, gi) =>
                  group.columns.map((col, ci) => {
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
