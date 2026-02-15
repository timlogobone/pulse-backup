import React from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

interface VariationBadgeProps {
  current: number;
  previous: number;
  className?: string;
  showIcon?: boolean;
  invertColor?: boolean; // true for cost metrics where decrease is positive
}

export function VariationBadge({ current, previous, className, showIcon = true, invertColor = false }: VariationBadgeProps) {
  if (previous === 0 || isNaN(previous)) {
    return <span className={cn("text-muted-foreground text-xs", className)}>—</span>;
  }
  
  const variation = ((current - previous) / previous) * 100;
  
  if (isNaN(variation) || !isFinite(variation)) {
    return <span className={cn("text-muted-foreground text-xs", className)}>—</span>;
  }
  
  const isPositive = variation > 0;
  const isNeutral = variation === 0;
  
  // For cost metrics, invert the color logic (decrease = good = green)
  const isGood = invertColor ? !isPositive : isPositive;
  
  return (
    <span className={cn(
      "inline-flex items-center gap-0.5 text-xs font-medium tabular-nums",
      isNeutral ? "text-muted-foreground" : isGood ? "text-emerald-500" : "text-red-500",
      className
    )}>
      {showIcon && (
        isNeutral ? <Minus className="h-3 w-3" /> :
        isPositive ? <TrendingUp className="h-3 w-3" /> : 
        <TrendingDown className="h-3 w-3" />
      )}
      {isPositive ? "+" : ""}{variation.toFixed(1)}%
    </span>
  );
}
