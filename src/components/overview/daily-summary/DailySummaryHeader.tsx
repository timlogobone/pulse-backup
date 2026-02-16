import React from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { Info } from "lucide-react";
import type { CompareMode } from "@/hooks/useDailySummary";

interface Props {
  compareMode: CompareMode;
  onCompareModeChange: (mode: CompareMode) => void;
}

const OPTIONS: { value: CompareMode; label: string; tip: string }[] = [
  { value: "d7", label: "vs D-7", tip: "Mesmo dia da semana passada (comparação mais justa)" },
  { value: "d1", label: "vs Ontem", tip: "Comparação com o dia anterior" },
  { value: "avg7", label: "vs Média 7d", tip: "Média dos últimos 7 dias" },
];

export function DailySummaryHeader({ compareMode, onCompareModeChange }: Props) {
  return (
    <div className="flex items-center gap-3">
      <Select value={compareMode} onValueChange={(v) => onCompareModeChange(v as CompareMode)}>
        <SelectTrigger className="w-[150px] h-8 text-xs bg-muted/30">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {OPTIONS.map((opt) => (
            <SelectItem key={opt.value} value={opt.value} className="text-xs">
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger>
            <Info className="h-3.5 w-3.5 text-muted-foreground" />
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs max-w-[240px]">
            D-7 compara com o mesmo dia da semana passada, evitando distorções de sazonalidade semanal.
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}
