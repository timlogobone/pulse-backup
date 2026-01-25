import React, { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { DailyKPI, calculateDerivedMetrics } from "@/hooks/useDailyData";
import { format, parseISO, isWeekend } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface DailyTableProps {
  days: DailyKPI[];
  onSave: (data: Partial<DailyKPI>) => void;
  isSaving: boolean;
  isLoading: boolean;
}

const editableFields = [
  { key: "revenue", label: "Receita", prefix: "R$" },
  { key: "spend", label: "Investimento", prefix: "R$" },
  { key: "sessions", label: "Sessões" },
  { key: "orders_paid", label: "Pag." },
  { key: "orders_approved", label: "Aprov." },
];

const calculatedFields = [
  { key: "roas", label: "ROAS", suffix: "x", decimals: 2 },
  { key: "cps", label: "CPS", prefix: "R$", decimals: 2 },
  { key: "conv_rate", label: "Conv%", suffix: "%", decimals: 2 },
  { key: "approval_rate", label: "Aprov%", suffix: "%", decimals: 1 },
  { key: "ticket", label: "Ticket", prefix: "R$", decimals: 0 },
];

export function DailyTable({ days, onSave, isSaving, isLoading }: DailyTableProps) {
  const [editingCell, setEditingCell] = useState<{ date: string; field: string } | null>(null);
  const [editValue, setEditValue] = useState("");

  const handleStartEdit = (date: string, field: string, currentValue: number) => {
    setEditingCell({ date, field });
    setEditValue(currentValue?.toString() || "");
  };

  const handleEndEdit = useCallback(
    (day: DailyKPI) => {
      if (!editingCell) return;

      const numValue = parseFloat(editValue) || 0;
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

  const formatValue = (value: number | null, decimals: number = 0) => {
    if (value === null || value === undefined) return "-";
    return value.toFixed(decimals);
  };

  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  // Calculate totals
  const totals = days.reduce(
    (acc, day) => ({
      revenue: acc.revenue + (day.revenue || 0),
      spend: acc.spend + (day.spend || 0),
      sessions: acc.sessions + (day.sessions || 0),
      orders_paid: acc.orders_paid + (day.orders_paid || 0),
      orders_approved: acc.orders_approved + (day.orders_approved || 0),
    }),
    { revenue: 0, spend: 0, sessions: 0, orders_paid: 0, orders_approved: 0 }
  );

  const totalsDerived = calculateDerivedMetrics(totals);

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Dados Diários</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20 sticky left-0 bg-background z-10 text-foreground">Dia</TableHead>
                {editableFields.map((f) => (
                  <TableHead key={f.key} className="text-right min-w-[80px] text-foreground/80">
                    {f.label}
                  </TableHead>
                ))}
                <TableHead className="w-px bg-border" />
                {calculatedFields.map((f) => (
                  <TableHead key={f.key} className="text-right min-w-[70px] text-foreground/70">
                    {f.label}
                  </TableHead>
                ))}
              </TableRow>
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
                      !hasData && "bg-muted/10"
                    )}
                  >
                    <TableCell className="font-medium sticky left-0 bg-background z-10 text-foreground">
                      <div className="flex flex-col">
                        <span>{dayNum}</span>
                        <span className="text-xs text-foreground/70 capitalize">{dayName}</span>
                      </div>
                    </TableCell>
                    
                    {editableFields.map((field) => {
                      const isEditing = editingCell?.date === day.date && editingCell?.field === field.key;
                      const value = day[field.key as keyof DailyKPI] as number;

                      return (
                        <TableCell key={field.key} className="text-right p-1">
                          {isEditing ? (
                            <Input
                              type="number"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onBlur={() => handleEndEdit(day)}
                              onKeyDown={(e) => handleKeyDown(e, day)}
                              className="h-8 text-right w-24"
                              autoFocus
                            />
                          ) : (
                            <button
                              onClick={() => handleStartEdit(day.date, field.key, value)}
                              className="w-full text-right hover:bg-muted/50 px-2 py-1 rounded transition-colors tabular-nums text-sm"
                            >
                              {field.prefix && value > 0 ? field.prefix : ""}
                              {value > 0 ? value.toLocaleString("pt-BR") : "-"}
                            </button>
                          )}
                        </TableCell>
                      );
                    })}

                    <TableCell className="w-px bg-border p-0" />

                    {calculatedFields.map((field) => {
                      const value = day[field.key as keyof DailyKPI] as number | null;
                      return (
                        <TableCell
                          key={field.key}
                          className="text-right text-foreground/70 tabular-nums text-sm"
                        >
                          {value !== null && value !== undefined ? (
                            <>
                              {field.prefix}
                              {formatValue(value, field.decimals)}
                              {field.suffix}
                            </>
                          ) : (
                            "-"
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );
              })}

              {/* Totals Row */}
              <TableRow className="border-t-2 font-bold bg-muted/30">
                <TableCell className="sticky left-0 bg-muted/30">TOTAL</TableCell>
                <TableCell className="text-right tabular-nums">
                  R$ {totals.revenue.toLocaleString("pt-BR")}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  R$ {totals.spend.toLocaleString("pt-BR")}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {totals.sessions.toLocaleString("pt-BR")}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {totals.orders_paid}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {totals.orders_approved}
                </TableCell>
                <TableCell className="w-px bg-border p-0" />
                <TableCell className="text-right tabular-nums">
                  {totalsDerived.roas?.toFixed(2)}x
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  R$ {totalsDerived.cps?.toFixed(2)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {totalsDerived.conv_rate?.toFixed(2)}%
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {totalsDerived.approval_rate?.toFixed(1)}%
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  R$ {totalsDerived.ticket?.toFixed(0)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>

        {isSaving && (
          <div className="flex items-center justify-center py-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
            Salvando...
          </div>
        )}
      </CardContent>
    </Card>
  );
}
