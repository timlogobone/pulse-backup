import React, { useState, useMemo } from "react";
import { Search, CalendarIcon, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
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
import { format, subDays, startOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { DateRange } from "react-day-picker";
import { cn } from "@/lib/utils";
import { AdProvider, PERIOD_PRESETS, PROVIDER_OPTIONS } from "@/lib/regionalConstants";

interface RegionalAdvancedFiltersProps {
  periodPreset: string;
  setPeriodPreset: (preset: string) => void;
  customDateRange?: DateRange;
  setCustomDateRange?: (range: DateRange | undefined) => void;
  regionFilter: BrazilianRegion | "all";
  setRegionFilter: (region: BrazilianRegion | "all") => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  providerFilter: AdProvider;
  setProviderFilter: (provider: AdProvider) => void;
}

export function RegionalAdvancedFilters({
  periodPreset,
  setPeriodPreset,
  customDateRange,
  setCustomDateRange,
  regionFilter,
  setRegionFilter,
  searchQuery,
  setSearchQuery,
  providerFilter,
  setProviderFilter,
}: RegionalAdvancedFiltersProps) {
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [tempDateRange, setTempDateRange] = useState<DateRange | undefined>(customDateRange);

  const handlePeriodChange = (value: string) => {
    setPeriodPreset(value);

    if (value === "custom") {
      if (!tempDateRange?.from) {
        setTempDateRange({
          from: subDays(new Date(), 30),
          to: new Date(),
        });
      }
      setTimeout(() => setIsCalendarOpen(true), 0);
      return;
    }

    setIsCalendarOpen(false);
    setCustomDateRange?.(undefined);
  };

  const handleApplyCustomRange = () => {
    if (!tempDateRange?.from || !tempDateRange?.to) return;
    setCustomDateRange?.(tempDateRange);
    setIsCalendarOpen(false);
  };

  const handleCancelCustomRange = () => {
    setTempDateRange(customDateRange);
    setIsCalendarOpen(false);
  };

  const clearCustomRange = () => {
    setIsCalendarOpen(false);
    setTempDateRange(undefined);
    setCustomDateRange?.(undefined);
    setPeriodPreset("30d");
  };

  const displayRange = customDateRange ?? tempDateRange;

  return (
    <div className="flex flex-col gap-3">
      {/* Row 1: Period + Provider */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        {/* Period selector */}
        <div className="flex items-center gap-2">
          <Select value={periodPreset} onValueChange={handlePeriodChange}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Período" />
            </SelectTrigger>
            <SelectContent>
              {PERIOD_PRESETS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {periodPreset === "custom" && (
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

              {customDateRange?.from && customDateRange?.to && (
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

        {/* Provider Toggle */}
        <ToggleGroup
          type="single"
          value={providerFilter}
          onValueChange={(v) => v && setProviderFilter(v as AdProvider)}
          className="bg-muted/30 rounded-lg p-1"
        >
          {PROVIDER_OPTIONS.map((option) => (
            <ToggleGroupItem
              key={option.value}
              value={option.value}
              size="sm"
              className="text-xs px-3"
            >
              {option.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      {/* Row 2: Region + Search */}
      <div className="flex flex-col sm:flex-row gap-3">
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
    </div>
  );
}
