import React from "react";
import { cn } from "@/lib/utils";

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
}

export function MetricCard({
  title,
  value,
  subtitle,
  delta,
  icon,
  className,
}: MetricCardProps) {
  return (
    <div className={cn("metric-card", className)}>
      <div className="flex items-start justify-between">
        <p className="metric-label">{title}</p>
        {icon && <div className="text-muted-foreground">{icon}</div>}
      </div>
      <div className="flex items-end gap-2">
        <p className="metric-value">{value}</p>
        {delta && (
          <span
            className={cn(
              "text-sm font-medium mb-1",
              delta.type === "positive" && "text-success",
              delta.type === "negative" && "text-destructive",
              delta.type === "neutral" && "text-muted-foreground"
            )}
          >
            {delta.type === "positive" ? "+" : delta.type === "negative" ? "" : ""}
            {delta.value}%
          </span>
        )}
      </div>
      {subtitle && (
        <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
      )}
    </div>
  );
}
