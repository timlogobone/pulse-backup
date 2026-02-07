import React, { useState } from "react";
import { Search, CalendarIcon, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { BrazilianRegion, REGION_NAMES } from "@/hooks/useRegionalAdsPerformance";
import { format, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { DateRange } from "react-day-picker";
import { cn } from "@/lib/utils";

interface RegionalFiltersProps {
  days: number;
  setDays: (days: number) => void;
  regionFilter: BrazilianRegion | "all";
  setRegionFilter: (region: BrazilianRegion | "all") => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  customDateRange?: DateRange;
  setCustomDateRange?: (range: DateRange | undefined) => void;
}

const PERIOD_OPTIONS = [
  { value: 7, label: "Últimos 7 dias" },
  { value: 14, label: "Últimos 14 dias" },
  { value: 30, label: "Últimos 30 dias" },
  { value: 60, label: "Últimos 60 dias" },
  { value: 90, label: "Últimos 90 dias" },
  { value: 180, label: "Últimos 180 dias" },
  { value: -1, label: "Personalizado" },
];

export function RegionalFilters({
  days,
  setDays,
  regionFilter,
  setRegionFilter,
  searchQuery,
  setSearchQuery,
  customDateRange,
  setCustomDateRange,
}: RegionalFiltersProps) {
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [tempDateRange, setTempDateRange] = useState<DateRange | undefined>(customDateRange);

  const handlePeriodChange = (value: string) => {
    const numValue = Number(value);
    if (numValue === -1) {
      // Open calendar for custom selection
      setIsCalendarOpen(true);
      // Initialize with last 30 days if no custom range
      if (!tempDateRange?.from) {
        setTempDateRange({
          from: subDays(new Date(), 30),
          to: new Date(),
        });
      }
    } else {
      setDays(numValue);
      setCustomDateRange?.(undefined);
    }
  };

  const handleApplyCustomRange = () => {
    if (tempDateRange?.from && tempDateRange?.to) {
      setCustomDateRange?.(tempDateRange);
      setDays(-1);
      setIsCalendarOpen(false);
    }
  };

  const handleCancelCustomRange = () => {
    setTempDateRange(customDateRange);
    setIsCalendarOpen(false);
  };

  const clearCustomRange = () => {
    setCustomDateRange?.(undefined);
    setDays(30);
  };

  const isCustomPeriod = days === -1 && customDateRange?.from && customDateRange?.to;
  const displayValue = isCustomPeriod ? "-1" : days.toString();

  return (
    <div className="flex flex-col sm:flex-row gap-3">
      {/* Period selector */}
      <div className="flex items-center gap-2">
        <Select value={displayValue} onValueChange={handlePeriodChange}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Período" />
          </SelectTrigger>
          <SelectContent>
            {PERIOD_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value.toString()}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Custom date range display */}
        {isCustomPeriod && (
          <div className="flex items-center gap-1 px-2 py-1 bg-muted rounded-md text-sm">
            <CalendarIcon className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-foreground">
              {format(customDateRange.from!, "dd/MM/yy", { locale: ptBR })} -{" "}
              {format(customDateRange.to!, "dd/MM/yy", { locale: ptBR })}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-5 w-5 ml-1"
              onClick={clearCustomRange}
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
        )}

        {/* Calendar popover */}
        <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
          <PopoverTrigger asChild>
            <span />
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <div className="p-4">
              <Calendar
                initialFocus
                mode="range"
                defaultMonth={tempDateRange?.from}
                selected={tempDateRange}
                onSelect={setTempDateRange}
                numberOfMonths={2}
                locale={ptBR}
                className={cn("pointer-events-auto")}
                disabled={{ after: new Date() }}
              />
              <div className="flex justify-end gap-2 mt-4 pt-4 border-t">
                <Button variant="outline" size="sm" onClick={handleCancelCustomRange}>
                  Cancelar
                </Button>
                <Button
                  size="sm"
                  onClick={handleApplyCustomRange}
                  disabled={!tempDateRange?.from || !tempDateRange?.to}
                >
                  Aplicar
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* Region filter */}
      <Select value={regionFilter} onValueChange={(v) => setRegionFilter(v as BrazilianRegion | "all")}>
        <SelectTrigger className="w-full sm:w-[180px]">
          <SelectValue placeholder="Região" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas as Regiões</SelectItem>
          {Object.entries(REGION_NAMES).map(([key, name]) => (
            <SelectItem key={key} value={key}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Search */}
      <div className="relative flex-1 max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar UF..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>
    </div>
  );
}
