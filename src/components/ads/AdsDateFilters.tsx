import React, { useState, useMemo } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Calendar as CalendarIcon } from "lucide-react";
import { subDays, subMonths, format, startOfMonth, startOfYear, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { DateRange } from "react-day-picker";

const PERIOD_OPTIONS = [
  { value: "today", label: "Hoje" },
  { value: "yesterday", label: "Ontem" },
  { value: "last7days", label: "Últimos 7 dias" },
  { value: "last14days", label: "Últimos 14 dias" },
  { value: "current_month", label: "Mês Atual" },
  { value: "last30days", label: "Último mês" },
  { value: "custom", label: "Personalizado" },
];

const COMPARISON_OPTIONS = [
  { value: "none", label: "Não comparar" },
  { value: "equivalent_period", label: "VS Período Equivalente" },
  { value: "same_period_last_month", label: "VS Mesmo Período Mês Anterior" },
  { value: "same_period_last_year", label: "VS Mesmo Período Ano Anterior" },
  { value: "avg_mtd", label: "VS Média Diária MTD" },
  { value: "avg_ytd", label: "VS Média Diária YTD" },
];

export type ComparisonType = "none" | "equivalent_period" | "same_period_last_month" | "same_period_last_year" | "avg_mtd" | "avg_ytd";

export interface ComparisonPeriod {
  start: Date;
  end: Date;
  label: string;
  normalize?: boolean;
  selectedDays?: number;
}

function getDateRange(period: string) {
  const today = new Date();
  let startDate = today;
  let endDate = today;
  switch (period) {
    case "today": break;
    case "yesterday": startDate = subDays(today, 1); endDate = subDays(today, 1); break;
    case "last7days": startDate = subDays(today, 6); break;
    case "last14days": startDate = subDays(today, 13); break;
    case "current_month": startDate = startOfMonth(today); break;
    case "last30days": startDate = subDays(today, 29); break;
    default: startDate = subDays(today, 29);
  }
  return { startDate, endDate };
}

function getComparisonPeriod(startDate: Date, endDate: Date, type: ComparisonType): ComparisonPeriod | null {
  const daysDiff = differenceInDays(endDate, startDate) + 1;
  switch (type) {
    case "none": return null;
    case "equivalent_period": {
      const end = subDays(startDate, 1);
      const start = subDays(end, daysDiff - 1);
      return { start, end, label: "VS Período Equivalente" };
    }
    case "same_period_last_month": return { start: subMonths(startDate, 1), end: subMonths(endDate, 1), label: "VS Mês Anterior" };
    case "same_period_last_year": return { start: subMonths(startDate, 12), end: subMonths(endDate, 12), label: "VS Ano Anterior" };
    case "avg_mtd": return { start: startOfMonth(new Date()), end: new Date(), label: "VS Média MTD", normalize: true, selectedDays: daysDiff };
    case "avg_ytd": return { start: startOfYear(new Date()), end: new Date(), label: "VS Média YTD", normalize: true, selectedDays: daysDiff };
    default: return null;
  }
}

interface AdsDateFiltersProps {
  onChange: (startDate: Date, endDate: Date, comparison: ComparisonPeriod | null, periodLabel: string) => void;
}

export function useAdsDateFilters() {
  const [periodType, setPeriodType] = useState("current_month");
  const [comparisonType, setComparisonType] = useState<ComparisonType>("equivalent_period");
  const [customDateRange, setCustomDateRange] = useState<DateRange | undefined>();
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  const { startDate, endDate } = useMemo(() => {
    if (periodType === "custom" && customDateRange?.from) {
      return { startDate: customDateRange.from, endDate: customDateRange.to || customDateRange.from };
    }
    return getDateRange(periodType);
  }, [periodType, customDateRange]);

  const comparisonPeriod = useMemo(() => getComparisonPeriod(startDate, endDate, comparisonType), [startDate, endDate, comparisonType]);

  const periodLabel = useMemo(() => {
    if (periodType === "custom" && customDateRange?.from) {
      const from = format(customDateRange.from, "dd/MM/yy", { locale: ptBR });
      const to = customDateRange.to ? format(customDateRange.to, "dd/MM/yy", { locale: ptBR }) : from;
      return `${from} - ${to}`;
    }
    return PERIOD_OPTIONS.find(p => p.value === periodType)?.label || periodType;
  }, [periodType, customDateRange]);

  const handlePeriodChange = (value: string) => {
    setPeriodType(value);
    if (value === "custom") setIsCalendarOpen(true);
  };

  const handleCustomDateSelect = (range: DateRange | undefined) => {
    setCustomDateRange(range);
    if (range?.from && range?.to) setIsCalendarOpen(false);
  };

  const FilterUI = () => (
    <div className="flex items-center gap-2 flex-wrap">
      <Select value={periodType} onValueChange={handlePeriodChange}>
        <SelectTrigger className="w-[180px] bg-muted/30">
          <CalendarIcon className="h-4 w-4 mr-2 text-muted-foreground" />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PERIOD_OPTIONS.map((opt) => (<SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>))}
        </SelectContent>
      </Select>

      {periodType === "custom" && (
        <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" className={cn("w-[240px] justify-start text-left font-normal bg-muted/30", !customDateRange?.from && "text-muted-foreground")}>
              <CalendarIcon className="mr-2 h-4 w-4" />
              {customDateRange?.from ? (
                customDateRange.to ? `${format(customDateRange.from, "dd/MM/yy")} - ${format(customDateRange.to, "dd/MM/yy")}` : format(customDateRange.from, "dd/MM/yy")
              ) : "Selecione as datas"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <CalendarComponent initialFocus mode="range" selected={customDateRange} onSelect={handleCustomDateSelect} numberOfMonths={2} locale={ptBR} className="p-3 pointer-events-auto" />
          </PopoverContent>
        </Popover>
      )}

      <Select value={comparisonType} onValueChange={(v) => setComparisonType(v as ComparisonType)}>
        <SelectTrigger className="w-[280px] bg-muted/30"><SelectValue /></SelectTrigger>
        <SelectContent>
          {COMPARISON_OPTIONS.map((opt) => (<SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>))}
        </SelectContent>
      </Select>
    </div>
  );

  return { startDate, endDate, comparisonPeriod, periodLabel, FilterUI };
}
