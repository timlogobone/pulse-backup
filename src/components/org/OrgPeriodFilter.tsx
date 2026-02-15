import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Calendar as CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export type OrgPeriod = "today" | "yesterday" | "7d" | "30d" | "mtd" | "last_month" | "3m" | "ytd" | "custom";

export interface OrgPeriodFilterValue {
  period: OrgPeriod;
  customFrom?: Date;
  customTo?: Date;
}

interface OrgPeriodFilterProps {
  value: OrgPeriod;
  onChange: (period: OrgPeriod) => void;
  customRange?: { from?: Date; to?: Date };
  onCustomRangeChange?: (range: { from?: Date; to?: Date }) => void;
}

const presets: { value: OrgPeriod; label: string }[] = [
  { value: "today", label: "Hoje" },
  { value: "yesterday", label: "Ontem" },
  { value: "7d", label: "7 dias" },
  { value: "30d", label: "30 dias" },
  { value: "mtd", label: "MTD" },
  { value: "last_month", label: "Mês passado" },
  { value: "3m", label: "3 meses" },
  { value: "ytd", label: "YTD" },
];

export function OrgPeriodFilter({ value, onChange, customRange, onCustomRangeChange }: OrgPeriodFilterProps) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [selectedRange, setSelectedRange] = useState<{ from?: Date; to?: Date }>(
    customRange || {}
  );

  const handleCustomSelect = (range: { from?: Date; to?: Date } | undefined) => {
    if (!range) return;
    setSelectedRange(range);
    if (range.from && range.to) {
      onCustomRangeChange?.(range);
      onChange("custom");
      setCalendarOpen(false);
    }
  };

  const customLabel = value === "custom" && customRange?.from && customRange?.to
    ? `${format(customRange.from, "dd/MM")} — ${format(customRange.to, "dd/MM")}`
    : "Personalizado";

  return (
    <div className="flex items-center gap-1.5">
      {presets.map((opt) => (
        <Badge
          key={opt.value}
          variant={value === opt.value ? "default" : "outline"}
          className={cn(
            "cursor-pointer text-xs px-2.5 py-1 transition-colors",
            value === opt.value ? "" : "hover:bg-muted/80"
          )}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </Badge>
      ))}

      <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
        <PopoverTrigger asChild>
          <Badge
            variant={value === "custom" ? "default" : "outline"}
            className={cn(
              "cursor-pointer text-xs px-2.5 py-1 transition-colors gap-1",
              value === "custom" ? "" : "hover:bg-muted/80"
            )}
          >
            <CalendarIcon className="h-3 w-3" />
            {customLabel}
          </Badge>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="end">
          <Calendar
            mode="range"
            selected={selectedRange as any}
            onSelect={handleCustomSelect as any}
            numberOfMonths={2}
            locale={ptBR}
            disabled={(date) => date > new Date()}
          />
          <div className="border-t p-2 text-xs text-muted-foreground text-center">
            Selecione o período inicial e final
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
