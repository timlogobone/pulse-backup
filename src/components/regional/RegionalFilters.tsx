import React, { useEffect, useState } from "react";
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
  const [isPickingCustom, setIsPickingCustom] = useState(false);
  const [tempDateRange, setTempDateRange] = useState<DateRange | undefined>(customDateRange);

  useEffect(() => {
    setTempDateRange(customDateRange);
  }, [customDateRange]);

  const handlePeriodChange = (value: string) => {
    const numValue = Number(value);

    if (numValue === -1) {
      setIsPickingCustom(true);

      // Initialize with last 30 days if no custom range yet.
      if (!tempDateRange?.from) {
        setTempDateRange({
          from: subDays(new Date(), 30),
          to: new Date(),
        });
      }

      // Wait the Select to close before opening the Popover (prevents overlay blocking clicks).
      setTimeout(() => setIsCalendarOpen(true), 0);
      return;
    }

    setIsPickingCustom(false);
    setIsCalendarOpen(false);
    setDays(numValue);
    setCustomDateRange?.(undefined);
  };

  const handleApplyCustomRange = () => {
    if (!tempDateRange?.from || !tempDateRange?.to) return;
    setCustomDateRange?.(tempDateRange);
    setDays(-1);
    setIsPickingCustom(false);
    setIsCalendarOpen(false);
  };

  const handleCancelCustomRange = () => {
    // If there's no applied custom range, exit picker mode.
    if (days !== -1) {
      setIsPickingCustom(false);
      setTempDateRange(customDateRange);
    } else {
      setTempDateRange(customDateRange);
    }
    setIsCalendarOpen(false);
  };

  const clearCustomRange = () => {
    setIsPickingCustom(false);
    setIsCalendarOpen(false);
    setTempDateRange(undefined);
    setCustomDateRange?.(undefined);
    setDays(30);
  };

  const isCustomPeriod = days === -1 || isPickingCustom;
  const displayValue = isCustomPeriod ? "-1" : days.toString();
  const displayRange = customDateRange ?? tempDateRange;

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

        {isCustomPeriod && (
          <div className="flex items-center gap-1">
            <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className={cn(
                    "justify-start text-left font-normal",
                    !displayRange?.from && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {displayRange?.from && displayRange?.to ? (
                    <span>
                      {format(displayRange.from, "dd/MM/yy", { locale: ptBR })} -{" "}
                      {format(displayRange.to, "dd/MM/yy", { locale: ptBR })}
                    </span>
                  ) : (
                    <span>Selecionar datas</span>
                  )}
                </Button>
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
                    className={cn("p-3 pointer-events-auto")}
                    disabled={{ after: new Date() }}
                  />
                  <div className="flex justify-end gap-2 mt-4 pt-4 border-t border-border">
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

            {(customDateRange?.from && customDateRange?.to) && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={clearCustomRange}
                aria-label="Limpar período personalizado"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        )}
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
