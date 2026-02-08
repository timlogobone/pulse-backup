import React from "react";
import { Button } from "@/components/ui/button";
import { Download, Star, StarOff } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RegionalPerformanceData } from "@/hooks/useRegionalAdsPerformance";
import { toast } from "@/hooks/use-toast";

interface RegionalExportButtonProps {
  data: RegionalPerformanceData[];
  filters: {
    period: string;
    provider: string;
    region: string;
    chip: string | null;
  };
}

function generateCSV(data: RegionalPerformanceData[], filters: RegionalExportButtonProps["filters"]): string {
  const headers = [
    "UF",
    "Estado",
    "Região",
    "Vendas (R$)",
    "Compras",
    "Investimento Total (R$)",
    "Meta Ads (R$)",
    "Google Ads (R$)",
    "ROAS",
    "Margem Ads %",
    "Sessões",
    "CVR %",
    "Novos Clientes",
    "CAC (R$)",
    "CPA (R$)",
    "Ticket Médio (R$)",
  ];

  const rows = data.map((row) => [
    row.state,
    row.stateName,
    row.region,
    row.revenue.toFixed(2),
    row.orders,
    row.estimatedSpend.toFixed(2),
    row.spendMeta.toFixed(2),
    row.spendGoogle.toFixed(2),
    row.roas.toFixed(2),
    row.marginPct.toFixed(2),
    row.sessions,
    row.conversionRate.toFixed(2),
    row.newCustomers,
    row.cac.toFixed(2),
    row.cpa.toFixed(2),
    row.avgTicket.toFixed(2),
  ]);

  const csvContent = [
    `# Performance Regional de Ads`,
    `# Período: ${filters.period}`,
    `# Provider: ${filters.provider}`,
    `# Região: ${filters.region}`,
    filters.chip ? `# Filtro: ${filters.chip}` : "",
    `# Gerado em: ${new Date().toLocaleString("pt-BR")}`,
    "",
    headers.join(","),
    ...rows.map((row) => row.join(",")),
  ]
    .filter(Boolean)
    .join("\n");

  return csvContent;
}

function downloadCSV(content: string, filename: string) {
  const blob = new Blob(["\ufeff" + content], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function RegionalExportButton({ data, filters }: RegionalExportButtonProps) {
  const handleExport = () => {
    if (data.length === 0) {
      toast({
        title: "Nenhum dado para exportar",
        description: "Aplique filtros que retornem resultados para exportar.",
        variant: "destructive",
      });
      return;
    }

    const csvContent = generateCSV(data, filters);
    const timestamp = new Date().toISOString().split("T")[0];
    const filename = `performance-regional-${filters.provider}-${timestamp}.csv`;
    
    downloadCSV(csvContent, filename);
    
    toast({
      title: "Exportação concluída",
      description: `${data.length} registros exportados para ${filename}`,
    });
  };

  return (
    <Button variant="outline" size="sm" onClick={handleExport} className="gap-2">
      <Download className="h-4 w-4" />
      <span className="hidden sm:inline">Exportar CSV</span>
    </Button>
  );
}

// Saved Filters Component (placeholder for future implementation)
export interface SavedFilter {
  id: string;
  name: string;
  rules: {
    period: string;
    provider: string;
    region: string;
    chip: string | null;
  };
}

interface RegionalSavedFiltersProps {
  savedFilters: SavedFilter[];
  onApplyFilter: (filter: SavedFilter) => void;
  onSaveCurrentFilter: (name: string) => void;
  onDeleteFilter: (id: string) => void;
}

export function RegionalSavedFilters({
  savedFilters,
  onApplyFilter,
  onSaveCurrentFilter,
  onDeleteFilter,
}: RegionalSavedFiltersProps) {
  const [isNaming, setIsNaming] = React.useState(false);
  const [filterName, setFilterName] = React.useState("");

  const handleSave = () => {
    if (filterName.trim()) {
      onSaveCurrentFilter(filterName.trim());
      setFilterName("");
      setIsNaming(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Star className="h-4 w-4" />
          <span className="hidden sm:inline">Favoritos</span>
          {savedFilters.length > 0 && (
            <span className="text-xs bg-primary/20 px-1.5 py-0.5 rounded">
              {savedFilters.length}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {savedFilters.length === 0 ? (
          <div className="px-2 py-3 text-center text-sm text-muted-foreground">
            Nenhum filtro salvo ainda
          </div>
        ) : (
          savedFilters.map((filter) => (
            <DropdownMenuItem
              key={filter.id}
              className="flex items-center justify-between"
              onClick={() => onApplyFilter(filter)}
            >
              <span>{filter.name}</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteFilter(filter.id);
                }}
              >
                <StarOff className="h-3 w-3" />
              </Button>
            </DropdownMenuItem>
          ))
        )}
        <DropdownMenuSeparator />
        {isNaming ? (
          <div className="p-2 space-y-2">
            <input
              type="text"
              placeholder="Nome do filtro..."
              value={filterName}
              onChange={(e) => setFilterName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
              className="w-full px-2 py-1 text-sm border rounded bg-background"
              autoFocus
            />
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" onClick={() => setIsNaming(false)}>
                Cancelar
              </Button>
              <Button size="sm" className="flex-1" onClick={handleSave}>
                Salvar
              </Button>
            </div>
          </div>
        ) : (
          <DropdownMenuItem onClick={() => setIsNaming(true)}>
            <Star className="h-4 w-4 mr-2" />
            Salvar filtro atual
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
