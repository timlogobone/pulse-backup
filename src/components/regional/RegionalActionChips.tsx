import React from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, Settings, FlaskConical, Scissors, AlertTriangle, X } from "lucide-react";
import { QuadrantType, QUADRANT_CONFIG } from "@/lib/regionalConstants";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface RegionalActionChipsProps {
  counts: Record<QuadrantType, number>;
  activeChip: QuadrantType | null;
  onChipClick: (chip: QuadrantType | null) => void;
}

const CHIP_ICONS: Record<QuadrantType, React.ReactNode> = {
  escalar: <TrendingUp className="h-3.5 w-3.5" />,
  otimizar: <Settings className="h-3.5 w-3.5" />,
  testar: <FlaskConical className="h-3.5 w-3.5" />,
  cortar: <Scissors className="h-3.5 w-3.5" />,
  anomalia: <AlertTriangle className="h-3.5 w-3.5" />,
};

export function RegionalActionChips({ counts, activeChip, onChipClick }: RegionalActionChipsProps) {
  const chips: QuadrantType[] = ["escalar", "otimizar", "testar", "cortar", "anomalia"];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground mr-1">Filtrar por:</span>
      <TooltipProvider>
        {chips.map((chip) => {
          const config = QUADRANT_CONFIG[chip];
          const count = counts[chip];
          const isActive = activeChip === chip;

          return (
            <Tooltip key={chip}>
              <TooltipTrigger asChild>
                <Badge
                  variant="outline"
                  className={cn(
                    "cursor-pointer transition-all gap-1.5 px-3 py-1.5",
                    isActive
                      ? `${config.bgColor} ${config.borderColor} ${config.color}`
                      : "hover:bg-muted/50"
                  )}
                  onClick={() => onChipClick(isActive ? null : chip)}
                >
                  {CHIP_ICONS[chip]}
                  <span>{config.label}</span>
                  <span
                    className={cn(
                      "ml-1 px-1.5 py-0.5 rounded-full text-xs font-medium",
                      isActive ? "bg-background/30" : "bg-muted"
                    )}
                  >
                    {count}
                  </span>
                  {isActive && <X className="h-3 w-3 ml-1" />}
                </Badge>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <p className="text-sm max-w-xs">{config.description}</p>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </TooltipProvider>
    </div>
  );
}
