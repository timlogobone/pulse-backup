import React, { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Settings2, ChevronDown, ArrowUp, ArrowDown, Search, CalendarIcon } from "lucide-react";
import { Campaign, Adset } from "@/hooks/useCreativeRadar";
import { AVAILABLE_METRICS } from "@/hooks/useCreativeMetricsConfig";
import { format, subDays, startOfDay, endOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { DateRange } from "react-day-picker";

interface CreativeRadarFiltersProps {
  days: number;
  setDays: (days: number) => void;
  campaignId: string | null;
  setCampaignId: (id: string | null) => void;
  adsetId: string | null;
  setAdsetId: (id: string | null) => void;
  campaigns: Campaign[];
  adsets: Adset[];
  primaryMetric: string;
  setPrimaryMetric: (metric: string) => void;
  visibleMetrics: string[];
  toggleMetric: (metricId: string) => void;
  // New props for sorting and filtering
  sortDirection: "desc" | "asc";
  setSortDirection: (dir: "desc" | "asc") => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  showOnlyWithSpend: boolean;
  setShowOnlyWithSpend: (value: boolean) => void;
  // Format filter
  formatFilter: string;
  setFormatFilter: (format: string) => void;
  // Custom date range
  customDateRange?: DateRange;
  setCustomDateRange?: (range: DateRange | undefined) => void;
}

const PERIOD_OPTIONS = [
  { value: "1", label: "Hoje" },
  { value: "7", label: "Últimos 7 dias" },
  { value: "14", label: "Últimos 14 dias" },
  { value: "30", label: "Últimos 30 dias" },
  { value: "60", label: "Últimos 60 dias" },
  { value: "90", label: "Últimos 90 dias" },
  { value: "custom", label: "Personalizado" },
];

const FORMAT_OPTIONS = [
  { value: "all", label: "Todos os tipos" },
  { value: "video", label: "Vídeo" },
  { value: "carousel", label: "Carrossel" },
  { value: "image", label: "Imagem" },
];

export function CreativeRadarFilters({
  days,
  setDays,
  campaignId,
  setCampaignId,
  adsetId,
  setAdsetId,
  campaigns,
  adsets,
  primaryMetric,
  setPrimaryMetric,
  visibleMetrics,
  toggleMetric,
  sortDirection,
  setSortDirection,
  searchQuery,
  setSearchQuery,
  showOnlyWithSpend,
  setShowOnlyWithSpend,
  formatFilter,
  setFormatFilter,
  customDateRange,
  setCustomDateRange,
}: CreativeRadarFiltersProps) {
  const [isCustomOpen, setIsCustomOpen] = useState(false);
  const [tempDateRange, setTempDateRange] = useState<DateRange | undefined>(customDateRange);

  // Filter adsets by selected campaign
  const filteredAdsets = campaignId
    ? adsets.filter((a) => a.campaignId === campaignId)
    : adsets;

  // Determine selected value for period selector
  const periodValue = customDateRange?.from && customDateRange?.to ? "custom" : String(days);

  const handlePeriodChange = (value: string) => {
    if (value === "custom") {
      setIsCustomOpen(true);
      // Initialize with last 7 days if no custom range set
      if (!tempDateRange?.from) {
        setTempDateRange({
          from: subDays(new Date(), 6),
          to: new Date(),
        });
      }
    } else {
      setDays(Number(value));
      setCustomDateRange?.(undefined);
    }
  };

  const handleApplyCustomRange = () => {
    if (tempDateRange?.from && tempDateRange?.to) {
      setCustomDateRange?.(tempDateRange);
      // Calculate days for the hook (will be ignored when customDateRange is set)
      const diffTime = Math.abs(tempDateRange.to.getTime() - tempDateRange.from.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      setDays(diffDays);
    }
    setIsCustomOpen(false);
  };

  const formatDateRangeLabel = () => {
    if (customDateRange?.from && customDateRange?.to) {
      return `${format(customDateRange.from, "dd/MM")} - ${format(customDateRange.to, "dd/MM")}`;
    }
    return PERIOD_OPTIONS.find(o => o.value === periodValue)?.label || "Período";
  };

  return (
    <div className="space-y-4">
      {/* First row: Period, Campaign, Adset, Format filters */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Period selector with custom date popover */}
        <Popover open={isCustomOpen} onOpenChange={setIsCustomOpen}>
          <div className="flex items-center gap-1">
            <Select value={periodValue} onValueChange={handlePeriodChange}>
              <SelectTrigger className="w-[160px] h-9">
                <SelectValue>
                  {formatDateRangeLabel()}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {PERIOD_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {periodValue === "custom" && (
              <PopoverTrigger asChild>
                <Button variant="outline" size="icon" className="h-9 w-9">
                  <CalendarIcon className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
            )}
          </div>
          <PopoverContent className="w-auto p-0" align="start">
            <div className="p-3 border-b border-border">
              <p className="text-sm font-medium">Selecione o período</p>
            </div>
            <Calendar
              mode="range"
              selected={tempDateRange}
              onSelect={setTempDateRange}
              numberOfMonths={2}
              locale={ptBR}
              disabled={(date) => date > new Date()}
              className={cn("p-3 pointer-events-auto")}
            />
            <div className="p-3 border-t border-border flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsCustomOpen(false)}>
                Cancelar
              </Button>
              <Button size="sm" onClick={handleApplyCustomRange} disabled={!tempDateRange?.from || !tempDateRange?.to}>
                Aplicar
              </Button>
            </div>
          </PopoverContent>
        </Popover>

        {/* Campaign filter */}
        <Select
          value={campaignId || "all"}
          onValueChange={(v) => {
            setCampaignId(v === "all" ? null : v);
            setAdsetId(null); // Reset adset when campaign changes
          }}
        >
          <SelectTrigger className="w-[200px] h-9">
            <SelectValue placeholder="Campanha" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as campanhas</SelectItem>
            {campaigns.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Adset filter */}
        <Select
          value={adsetId || "all"}
          onValueChange={(v) => setAdsetId(v === "all" ? null : v)}
          disabled={filteredAdsets.length === 0}
        >
          <SelectTrigger className="w-[200px] h-9">
            <SelectValue placeholder="Conjunto" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os conjuntos</SelectItem>
            {filteredAdsets.map((a) => (
              <SelectItem key={a.id} value={a.id}>
            {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Format filter */}
        <Select value={formatFilter} onValueChange={setFormatFilter}>
          <SelectTrigger className="w-[150px] h-9">
            <SelectValue placeholder="Tipo" />
          </SelectTrigger>
          <SelectContent>
            {FORMAT_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex-1" />

        {/* Active only toggle */}
        <div className="flex items-center gap-2">
          <Switch
            id="active-only"
            checked={showOnlyWithSpend}
            onCheckedChange={setShowOnlyWithSpend}
          />
          <Label htmlFor="active-only" className="text-sm text-muted-foreground cursor-pointer">
            Apenas ativos
          </Label>
        </div>
      </div>

      {/* Second row: Search, Primary metric, Sort, Metrics config */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Search input */}
        <div className="relative w-[240px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome do ad..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9"
          />
        </div>

        <div className="flex-1" />

        {/* Primary metric selector with sort direction */}
        <div className="flex items-center gap-1">
          <Select value={primaryMetric} onValueChange={setPrimaryMetric}>
            <SelectTrigger className="w-[180px] h-9">
              <span className="text-muted-foreground mr-1">Ordenar por:</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AVAILABLE_METRICS.filter((m) => visibleMetrics.includes(m.id)).map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Sort direction toggle */}
          <Button
            variant="outline"
            size="icon"
            className="h-9 w-9"
            onClick={() => setSortDirection(sortDirection === "desc" ? "asc" : "desc")}
            title={sortDirection === "desc" ? "Maior para menor" : "Menor para maior"}
          >
            {sortDirection === "desc" ? (
              <ArrowDown className="h-4 w-4" />
            ) : (
              <ArrowUp className="h-4 w-4" />
            )}
          </Button>
        </div>

        {/* Visible metrics dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-9 gap-2">
              <Settings2 className="h-4 w-4" />
              Métricas
              <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>Métricas visíveis</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {AVAILABLE_METRICS.map((metric) => (
              <DropdownMenuCheckboxItem
                key={metric.id}
                checked={visibleMetrics.includes(metric.id)}
                onCheckedChange={() => toggleMetric(metric.id)}
              >
                {metric.label}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
