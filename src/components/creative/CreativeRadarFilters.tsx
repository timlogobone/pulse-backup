import React from "react";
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
import { Button } from "@/components/ui/button";
import { Settings2, ChevronDown } from "lucide-react";
import { Campaign, Adset } from "@/hooks/useCreativeRadar";
import { AVAILABLE_METRICS } from "@/hooks/useCreativeMetricsConfig";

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
}

const PERIOD_OPTIONS = [
  { value: "7", label: "Últimos 7 dias" },
  { value: "14", label: "Últimos 14 dias" },
  { value: "30", label: "Últimos 30 dias" },
  { value: "60", label: "Últimos 60 dias" },
  { value: "90", label: "Últimos 90 dias" },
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
}: CreativeRadarFiltersProps) {
  // Filter adsets by selected campaign
  const filteredAdsets = campaignId
    ? adsets.filter((a) => a.campaignId === campaignId)
    : adsets;

  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* Period selector */}
      <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
        <SelectTrigger className="w-[160px] h-9">
          <SelectValue placeholder="Período" />
        </SelectTrigger>
        <SelectContent>
          {PERIOD_OPTIONS.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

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

      <div className="flex-1" />

      {/* Primary metric selector */}
      <Select value={primaryMetric} onValueChange={setPrimaryMetric}>
        <SelectTrigger className="w-[180px] h-9">
          <span className="text-muted-foreground mr-1">Principal:</span>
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
  );
}
