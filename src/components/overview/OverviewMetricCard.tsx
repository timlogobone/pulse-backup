import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus, HelpCircle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface OverviewMetricCardProps {
  title: string;
  value: string | number;
  delta?: number;
  deltaType?: "positive" | "negative" | "neutral";
  previousValue?: number;
  comparisonLabel?: string | null;
  prefix?: string;
  suffix?: string;
  format?: "currency" | "percent" | "number" | "decimal";
  tooltip?: string;
}

function formatValue(
  value: string | number,
  format?: "currency" | "percent" | "number" | "decimal",
  prefix?: string,
  suffix?: string
): string {
  if (typeof value === "string") return value;

  let formatted: string;
  switch (format) {
    case "currency":
      formatted = new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(value);
      break;
    case "percent":
      formatted = `${value.toFixed(2)}%`;
      break;
    case "decimal":
      formatted = value.toFixed(2);
      break;
    default:
      formatted = new Intl.NumberFormat("pt-BR").format(Math.round(value));
  }

  return `${prefix || ""}${formatted}${suffix || ""}`;
}

export function OverviewMetricCard({
  title,
  value,
  delta,
  deltaType = "neutral",
  previousValue,
  comparisonLabel,
  prefix,
  suffix,
  format = "number",
  tooltip,
}: OverviewMetricCardProps) {
  const DeltaIcon = deltaType === "positive" 
    ? TrendingUp 
    : deltaType === "negative" 
    ? TrendingDown 
    : Minus;

  return (
    <Card className="bg-card/50 border-border/50 hover:bg-card/80 transition-colors">
      <CardContent className="p-3">
        <div className="flex items-center justify-between gap-1 mb-1">
          <p className="text-xs text-muted-foreground truncate">{title}</p>
          {tooltip && (
            <Tooltip>
              <TooltipTrigger asChild>
                <HelpCircle className="h-3 w-3 text-muted-foreground/50 hover:text-muted-foreground cursor-help shrink-0" />
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs">
                <p className="text-sm">{tooltip}</p>
              </TooltipContent>
            </Tooltip>
          )}
        </div>
        <p className="text-lg font-semibold tabular-nums truncate">
          {formatValue(value, format, prefix, suffix)}
        </p>
        {comparisonLabel && (delta !== undefined || previousValue !== undefined) && (
          <div className="flex items-center gap-1 mt-1 flex-wrap">
            <div
              className={cn(
                "flex items-center gap-0.5 text-xs font-medium shrink-0",
                deltaType === "positive" && "text-success",
                deltaType === "negative" && "text-destructive",
                deltaType === "neutral" && "text-muted-foreground"
              )}
            >
              <DeltaIcon className="h-3 w-3" />
              <span>{(delta || 0) > 0 ? "+" : ""}{(delta || 0).toFixed(2)}%</span>
            </div>
            {previousValue !== undefined && (
              <span className="text-[10px] text-muted-foreground truncate">
                {comparisonLabel} ({formatValue(previousValue, format)})
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}