import React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { AVAILABLE_METRICS, CREATIVE_BENCHMARKS } from "@/hooks/useCreativeMetricsConfig";

interface CreativeMetricRowProps {
  metricId: string;
  value: number;
  isPrimary: boolean;
  benchmarkStatus?: "low" | "avg" | "high";
  isDragging?: boolean;
}

function formatMetricValue(metricId: string, value: number): string {
  const metric = AVAILABLE_METRICS.find((m) => m.id === metricId);
  if (!metric) return String(value);

  const decimals = metric.decimals ?? 0;

  switch (metric.format) {
    case "percent":
      return `${value.toFixed(decimals)}%`;
    case "currency":
      return value.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      });
    case "multiplier":
      return `${value.toFixed(decimals)}x`;
    case "number":
    default:
      return value.toLocaleString("pt-BR");
  }
}

function getMetricLabel(metricId: string): string {
  const metric = AVAILABLE_METRICS.find((m) => m.id === metricId);
  return metric?.label || metricId;
}

export function CreativeMetricRow({
  metricId,
  value,
  isPrimary,
  benchmarkStatus = "avg",
  isDragging = false,
}: CreativeMetricRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ id: metricId });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const benchmarkColors = {
    low: "text-red-400",
    avg: "text-amber-400",
    high: "text-green-400",
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-center gap-2 py-1.5 px-2 rounded-md text-sm",
        "hover:bg-muted/30 transition-colors group",
        isDragging && "opacity-50 bg-muted/50"
      )}
    >
      <button
        {...attributes}
        {...listeners}
        className="opacity-0 group-hover:opacity-60 hover:opacity-100 cursor-grab active:cursor-grabbing touch-none"
      >
        <GripVertical className="h-3.5 w-3.5 text-muted-foreground" />
      </button>
      <span className="flex-1 text-muted-foreground truncate text-xs">
        {getMetricLabel(metricId)}
      </span>
      <span
        className={cn(
          "font-medium tabular-nums",
          isPrimary && CREATIVE_BENCHMARKS[metricId] && benchmarkColors[benchmarkStatus]
        )}
      >
        {formatMetricValue(metricId, value)}
      </span>
    </div>
  );
}
