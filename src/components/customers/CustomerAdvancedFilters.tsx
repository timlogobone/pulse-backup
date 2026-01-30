import React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Filter, ChevronDown, ChevronUp, X, Zap, Target, TrendingUp, AlertTriangle, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AdvancedFilters {
  recency: string | null;
  frequency: string | null;
  value: string | null;
  states: string[];
  journey: string | null;
}

export interface FilterPreset {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  filters: AdvancedFilters;
  color: string;
}

export const FILTER_PRESETS: FilterPreset[] = [
  {
    id: "winback_urgent",
    name: "Winback Urgente",
    description: "2+ pedidos, 60-90 dias, ticket >R$200",
    icon: <AlertTriangle className="h-3.5 w-3.5" />,
    color: "hsl(25, 95%, 53%)",
    filters: {
      recency: "61-90",
      frequency: "2+",
      value: ">200",
      states: [],
      journey: null,
    },
  },
  {
    id: "accelerate_2nd",
    name: "Acelerar 2ª Compra",
    description: "1 pedido, 15-45 dias",
    icon: <Zap className="h-3.5 w-3.5" />,
    color: "hsl(262, 83%, 58%)",
    filters: {
      recency: "15-45",
      frequency: "1",
      value: null,
      states: [],
      journey: null,
    },
  },
  {
    id: "vip_upsell",
    name: "VIPs para Upsell",
    description: "3+ pedidos, <30 dias, ticket >R$300",
    icon: <TrendingUp className="h-3.5 w-3.5" />,
    color: "hsl(142, 76%, 36%)",
    filters: {
      recency: "0-30",
      frequency: "3+",
      value: ">300",
      states: [],
      journey: null,
    },
  },
  {
    id: "inactive_high_value",
    name: "Inativos Alto Valor",
    description: ">90 dias, LTV >R$500",
    icon: <Target className="h-3.5 w-3.5" />,
    color: "hsl(0, 84%, 60%)",
    filters: {
      recency: ">90",
      frequency: null,
      value: ">500",
      states: [],
      journey: null,
    },
  },
  {
    id: "new_promising",
    name: "Novos Promissores",
    description: "1 pedido, <30 dias, ticket >R$150",
    icon: <Sparkles className="h-3.5 w-3.5" />,
    color: "hsl(217, 91%, 60%)",
    filters: {
      recency: "0-30",
      frequency: "1",
      value: ">150",
      states: [],
      journey: null,
    },
  },
];

const RECENCY_OPTIONS = [
  { value: "0-30", label: "0–30 dias" },
  { value: "31-60", label: "31–60 dias" },
  { value: "61-90", label: "61–90 dias" },
  { value: "91-180", label: "91–180 dias" },
  { value: ">180", label: ">180 dias" },
];

const FREQUENCY_OPTIONS = [
  { value: "1", label: "1 pedido" },
  { value: "2", label: "2 pedidos" },
  { value: "3-4", label: "3–4 pedidos" },
  { value: "5+", label: "5+ pedidos" },
  { value: "2+", label: "2+ pedidos" },
  { value: "3+", label: "3+ pedidos" },
];

const VALUE_OPTIONS = [
  { value: "<100", label: "<R$100" },
  { value: "100-300", label: "R$100–300" },
  { value: "300-500", label: "R$300–500" },
  { value: ">500", label: ">R$500" },
  { value: ">150", label: ">R$150" },
  { value: ">200", label: ">R$200" },
  { value: ">300", label: ">R$300" },
];

const STATE_OPTIONS = [
  { value: "SP", label: "São Paulo" },
  { value: "RJ", label: "Rio de Janeiro" },
  { value: "MG", label: "Minas Gerais" },
  { value: "RS", label: "Rio Grande do Sul" },
  { value: "PR", label: "Paraná" },
  { value: "SC", label: "Santa Catarina" },
  { value: "BA", label: "Bahia" },
];

const JOURNEY_OPTIONS = [
  { value: "post_1st", label: "Pós-1ª compra" },
  { value: "post_2nd", label: "Pós-2ª compra" },
  { value: "hot_base", label: "Base quente" },
  { value: "cold_base", label: "Base fria" },
];

interface CustomerAdvancedFiltersProps {
  filters: AdvancedFilters;
  onFiltersChange: (filters: AdvancedFilters) => void;
  onClear: () => void;
  activePreset: string | null;
  onPresetSelect: (preset: FilterPreset | null) => void;
}

export const EMPTY_FILTERS: AdvancedFilters = {
  recency: null,
  frequency: null,
  value: null,
  states: [],
  journey: null,
};

export function CustomerAdvancedFilters({
  filters,
  onFiltersChange,
  onClear,
  activePreset,
  onPresetSelect,
}: CustomerAdvancedFiltersProps) {
  const [isOpen, setIsOpen] = React.useState(false);

  const hasActiveFilters = 
    filters.recency || 
    filters.frequency || 
    filters.value || 
    filters.states.length > 0 || 
    filters.journey;

  const activeFiltersCount = [
    filters.recency,
    filters.frequency,
    filters.value,
    filters.states.length > 0 ? "states" : null,
    filters.journey,
  ].filter(Boolean).length;

  const handleOptionClick = (
    key: keyof Omit<AdvancedFilters, "states">,
    value: string
  ) => {
    onPresetSelect(null); // Clear preset when manually selecting
    onFiltersChange({
      ...filters,
      [key]: filters[key] === value ? null : value,
    });
  };

  const handleStateToggle = (state: string) => {
    onPresetSelect(null);
    const newStates = filters.states.includes(state)
      ? filters.states.filter((s) => s !== state)
      : [...filters.states, state];
    onFiltersChange({ ...filters, states: newStates });
  };

  const handlePresetClick = (preset: FilterPreset) => {
    if (activePreset === preset.id) {
      onPresetSelect(null);
      onClear();
    } else {
      onPresetSelect(preset);
      onFiltersChange(preset.filters);
    }
  };

  const handleClear = () => {
    onPresetSelect(null);
    onClear();
  };

  return (
    <div className="space-y-3">
      {/* Preset Recipes */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-foreground/60 uppercase tracking-wide">
          Receitas Prontas
        </p>
        <div className="flex flex-wrap gap-2">
          {FILTER_PRESETS.map((preset) => {
            const isActive = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => handlePresetClick(preset)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all",
                  isActive
                    ? "text-white shadow-sm"
                    : "bg-muted/50 text-foreground/70 hover:bg-muted"
                )}
                style={{
                  backgroundColor: isActive ? preset.color : undefined,
                }}
                title={preset.description}
              >
                {preset.icon}
                {preset.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Advanced Filters */}
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-between h-9 px-3 bg-muted/30 hover:bg-muted/50"
          >
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4" />
              <span className="text-sm font-medium">Filtros Avançados</span>
              {activeFiltersCount > 0 && (
                <Badge variant="secondary" className="h-5 px-1.5 text-xs">
                  {activeFiltersCount}
                </Badge>
              )}
            </div>
            {isOpen ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>
        </CollapsibleTrigger>

        <CollapsibleContent className="pt-3">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 p-4 bg-muted/20 rounded-lg border border-border/50">
            {/* Recency */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-foreground/70">Recência</p>
              <div className="flex flex-wrap gap-1.5">
                {RECENCY_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => handleOptionClick("recency", option.value)}
                    className={cn(
                      "px-2 py-1 rounded text-xs transition-all",
                      filters.recency === option.value
                        ? "bg-primary text-primary-foreground"
                        : "bg-background border border-border hover:bg-muted"
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Frequency */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-foreground/70">Frequência</p>
              <div className="flex flex-wrap gap-1.5">
                {FREQUENCY_OPTIONS.slice(0, 4).map((option) => (
                  <button
                    key={option.value}
                    onClick={() => handleOptionClick("frequency", option.value)}
                    className={cn(
                      "px-2 py-1 rounded text-xs transition-all",
                      filters.frequency === option.value
                        ? "bg-primary text-primary-foreground"
                        : "bg-background border border-border hover:bg-muted"
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Value */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-foreground/70">Ticket Médio</p>
              <div className="flex flex-wrap gap-1.5">
                {VALUE_OPTIONS.slice(0, 4).map((option) => (
                  <button
                    key={option.value}
                    onClick={() => handleOptionClick("value", option.value)}
                    className={cn(
                      "px-2 py-1 rounded text-xs transition-all",
                      filters.value === option.value
                        ? "bg-primary text-primary-foreground"
                        : "bg-background border border-border hover:bg-muted"
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Location */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-foreground/70">Estados</p>
              <div className="flex flex-wrap gap-1.5">
                {STATE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => handleStateToggle(option.value)}
                    className={cn(
                      "px-2 py-1 rounded text-xs transition-all",
                      filters.states.includes(option.value)
                        ? "bg-primary text-primary-foreground"
                        : "bg-background border border-border hover:bg-muted"
                    )}
                  >
                    {option.value}
                  </button>
                ))}
              </div>
            </div>

            {/* Journey Stage */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-foreground/70">Jornada</p>
              <div className="flex flex-wrap gap-1.5">
                {JOURNEY_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => handleOptionClick("journey", option.value)}
                    className={cn(
                      "px-2 py-1 rounded text-xs transition-all",
                      filters.journey === option.value
                        ? "bg-primary text-primary-foreground"
                        : "bg-background border border-border hover:bg-muted"
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Clear Filters Button */}
          {hasActiveFilters && (
            <div className="flex justify-end mt-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClear}
                className="text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <X className="h-3.5 w-3.5 mr-1" />
                Limpar Filtros
              </Button>
            </div>
          )}
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
