import React from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BrazilianRegion, REGION_NAMES } from "@/hooks/useRegionalAdsPerformance";

interface RegionalFiltersProps {
  days: number;
  setDays: (days: number) => void;
  regionFilter: BrazilianRegion | "all";
  setRegionFilter: (region: BrazilianRegion | "all") => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

const PERIOD_OPTIONS = [
  { value: 30, label: "Últimos 30 dias" },
  { value: 60, label: "Últimos 60 dias" },
  { value: 90, label: "Últimos 90 dias" },
  { value: 180, label: "Últimos 180 dias" },
];

export function RegionalFilters({
  days,
  setDays,
  regionFilter,
  setRegionFilter,
  searchQuery,
  setSearchQuery,
}: RegionalFiltersProps) {
  return (
    <div className="flex flex-col sm:flex-row gap-3">
      {/* Period selector */}
      <Select value={days.toString()} onValueChange={(v) => setDays(Number(v))}>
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
