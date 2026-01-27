import React from "react";
import { cn } from "@/lib/utils";
import { HelpCircle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  delta?: {
    value: number;
    type: "positive" | "negative" | "neutral";
  };
  icon?: React.ReactNode;
  className?: string;
  compact?: boolean;
  tooltip?: string;
}

export function MetricCard({
  title,
  value,
  subtitle,
  delta,
  icon,
  className,
  compact = false,
  tooltip,
}: MetricCardProps) {
  return (
    <div className={cn(
      "metric-card",
      compact && "p-4 space-y-1",
      className
    )}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <p className={cn(
            "metric-label truncate",
            compact && "text-xs"
          )}>{title}</p>
          {tooltip && (
            <Tooltip>
              <TooltipTrigger asChild>
                <HelpCircle className="h-3.5 w-3.5 text-muted-foreground/50 hover:text-muted-foreground cursor-help shrink-0" />
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs">
                <p className="text-sm">{tooltip}</p>
              </TooltipContent>
            </Tooltip>
          )}
        </div>
        {icon && <div className="text-foreground/70 flex-shrink-0">{icon}</div>}
      </div>
      <div className="flex items-end gap-2 min-w-0">
        <p className={cn(
          "metric-value tabular-nums truncate",
          compact && "text-xl sm:text-2xl"
        )}>{value}</p>
        {delta && (
          <span
            className={cn(
              "text-sm font-medium mb-1 flex-shrink-0",
              delta.type === "positive" && "text-success",
              delta.type === "negative" && "text-destructive",
              delta.type === "neutral" && "text-foreground/70"
            )}
          >
            {delta.type === "positive" ? "+" : delta.type === "negative" ? "" : ""}
            {delta.value}%
          </span>
        )}
      </div>
      {subtitle && (
        <p className={cn(
          "text-sm text-foreground/70 mt-1 truncate",
          compact && "text-xs"
        )}>{subtitle}</p>
      )}
    </div>
  );
}
