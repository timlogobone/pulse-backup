import React from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MONTH_NAMES } from "@/lib/constants";

interface PlanningFiltersProps {
  viewMode: "planned" | "executed" | "compare";
  onViewModeChange: (mode: "planned" | "executed" | "compare") => void;
  selectedMonth: number;
  onMonthChange: (month: number) => void;
  onExport?: () => void;
}

export function PlanningFilters({
  viewMode,
  onViewModeChange,
  selectedMonth,
  onMonthChange,
  onExport,
}: PlanningFiltersProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <Tabs value={viewMode} onValueChange={(v) => onViewModeChange(v as "planned" | "executed" | "compare")}>
          <TabsList className="bg-secondary/50">
            <TabsTrigger value="planned" className="text-xs">Planejado</TabsTrigger>
            <TabsTrigger value="executed" className="text-xs">Executado</TabsTrigger>
            <TabsTrigger value="compare" className="text-xs">Comparar</TabsTrigger>
          </TabsList>
        </Tabs>

        <Select 
          value={selectedMonth.toString()} 
          onValueChange={(v) => onMonthChange(parseInt(v))}
        >
          <SelectTrigger className="w-[140px] bg-secondary/30 border-border/50">
            <SelectValue placeholder="Mês" />
          </SelectTrigger>
          <SelectContent>
            {MONTH_NAMES.map((name, index) => (
              <SelectItem key={index} value={(index + 1).toString()}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center gap-2">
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