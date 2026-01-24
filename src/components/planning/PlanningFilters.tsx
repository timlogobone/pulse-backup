import React from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Download, Settings, BarChart3 } from "lucide-react";

interface PlanningFiltersProps {
  viewMode: "planned" | "executed" | "compare";
  onViewModeChange: (mode: "planned" | "executed" | "compare") => void;
  groupBy: "quarter" | "month";
  onGroupByChange: (group: "quarter" | "month") => void;
  onExport?: () => void;
  onEditDrivers?: () => void;
}

export function PlanningFilters({
  viewMode,
  onViewModeChange,
  groupBy,
  onGroupByChange,
  onExport,
  onEditDrivers,
}: PlanningFiltersProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <Tabs value={viewMode} onValueChange={(v) => onViewModeChange(v as "planned" | "executed" | "compare")}>
          <TabsList className="bg-secondary/50">
            <TabsTrigger value="planned" className="text-xs">Planejado</TabsTrigger>
            <TabsTrigger value="executed" className="text-xs">Executado</TabsTrigger>
            <TabsTrigger value="compare" className="text-xs">Comparar</TabsTrigger>
          </TabsList>
        </Tabs>

        <Tabs value={groupBy} onValueChange={(v) => onGroupByChange(v as "quarter" | "month")}>
          <TabsList className="bg-secondary/50">
            <TabsTrigger value="quarter" className="text-xs">Trimestre</TabsTrigger>
            <TabsTrigger value="month" className="text-xs">Mês</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="flex items-center gap-2">
        {onEditDrivers && (
          <Button variant="outline" size="sm" onClick={onEditDrivers}>
            <Settings className="h-4 w-4 mr-2" />
            Editar Drivers
          </Button>
        )}
        {onExport && (
          <Button variant="outline" size="sm" onClick={onExport}>
            <Download className="h-4 w-4 mr-2" />
            Exportar XLS
          </Button>
        )}
      </div>
    </div>
  );
}
