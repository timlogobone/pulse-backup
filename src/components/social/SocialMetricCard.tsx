import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { HelpCircle, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { SocialSparkline } from "./SocialSparkline";
import { cn } from "@/lib/utils";

interface SubMetric {
  label: string;
  value: string | number;
  variation?: number | null;
  tooltip?: string;
}

interface ProgressBar {
  label: string;
  percent: number;
  color: "primary" | "secondary" | "muted";
}

interface SocialMetricCardProps {
  title: string;
  value: number;
  variation?: number | null;
  previousValue?: number;
  tooltip?: string;
  sparklineData?: number[];
  sparklineColor?: string;
  subMetrics?: SubMetric[];
  progressBars?: ProgressBar[];
  icon?: React.ReactNode;
  className?: string;
}

function formatNumber(value: number): string {
  return value.toLocaleString("pt-BR");
}

function formatVariation(variation: number | null | undefined): {
  text: string;
  isPositive: boolean;
  isNeutral: boolean;
} {
  if (variation === null || variation === undefined || !isFinite(variation)) {
    return { text: "—", isPositive: false, isNeutral: true };
  }
  
  const isPositive = variation > 0;
  const isNeutral = variation === 0;
  const text = `${isPositive ? "+" : ""}${variation.toFixed(1)}%`;
  
  return { text, isPositive, isNeutral };
}

function calculateVariation(current: number, previous?: number): number | null {
  if (!previous || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export function SocialMetricCard({
  title,
  value,
  variation,
  previousValue,
  tooltip,
  sparklineData = [],
  sparklineColor = "hsl(var(--primary))",
  subMetrics = [],
  progressBars = [],
  icon,
  className,
}: SocialMetricCardProps) {
  // Calculate variation from previousValue if not provided
  const calculatedVariation = variation !== undefined ? variation : calculateVariation(value, previousValue);
  const variationInfo = formatVariation(calculatedVariation);

  return (
    <Card className={cn("glass-card h-full", className)}>
      <CardContent className="p-4 space-y-3">
        {/* Header: Title + Sparkline */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {icon}
            <span className="text-sm font-medium text-foreground/70 truncate">
              {title}
            </span>
            {tooltip && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <HelpCircle className="h-3.5 w-3.5 text-foreground/40 cursor-help flex-shrink-0" />
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-[280px] bg-popover border-border">
                    <p className="text-xs">{tooltip}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
          
          {sparklineData.length > 0 && (
            <SocialSparkline 
              data={sparklineData} 
              color={sparklineColor}
              height={28}
              width={72}
            />
          )}
        </div>

        {/* Main Value + Variation */}
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold tabular-nums">
            {formatNumber(value)}
          </span>
          <span
            className={cn(
              "text-xs font-medium flex items-center gap-0.5",
              variationInfo.isNeutral
                ? "text-foreground/50"
                : variationInfo.isPositive
                ? "text-emerald-500"
                : "text-red-500"
            )}
          >
            {!variationInfo.isNeutral && (
              variationInfo.isPositive 
                ? <TrendingUp className="h-3 w-3" />
                : <TrendingDown className="h-3 w-3" />
            )}
            {variationInfo.text}
          </span>
        </div>

        {/* Sub Metrics */}
        {subMetrics.length > 0 && (
          <div className="space-y-2 pt-1">
            {subMetrics.map((subMetric, index) => {
              const subVariationInfo = formatVariation(subMetric.variation);
              const displayValue = typeof subMetric.value === "number" 
                ? formatNumber(subMetric.value) 
                : subMetric.value;

              return (
                <div key={index} className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-1.5 text-foreground/60">
                    <span className="truncate">{subMetric.label}</span>
                    {subMetric.tooltip && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <HelpCircle className="h-3 w-3 text-foreground/30 cursor-help flex-shrink-0" />
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-[240px] bg-popover border-border">
                            <p className="text-xs">{subMetric.tooltip}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {subMetric.variation !== undefined && subMetric.variation !== null && (
                      <span
                        className={cn(
                          "text-[10px] font-medium",
                          subVariationInfo.isNeutral
                            ? "text-foreground/40"
                            : subVariationInfo.isPositive
                            ? "text-emerald-500"
                            : "text-red-500"
                        )}
                      >
                        {subVariationInfo.text}
                      </span>
                    )}
                    <span className="font-medium tabular-nums text-foreground/80">
                      {displayValue}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Progress Bars */}
        {progressBars.length > 0 && (
          <div className="space-y-2 pt-1">
            {progressBars.map((bar, index) => (
              <div key={index} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-foreground/60 truncate">{bar.label}</span>
                  <span className="font-medium tabular-nums text-foreground/70">
                    {bar.percent.toFixed(0)}%
                  </span>
                </div>
                <Progress 
                  value={bar.percent} 
                  className={cn(
                    "h-1.5",
                    bar.color === "primary" && "[&>div]:bg-primary",
                    bar.color === "secondary" && "[&>div]:bg-primary/60",
                    bar.color === "muted" && "[&>div]:bg-muted-foreground/40"
                  )}
                />
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
