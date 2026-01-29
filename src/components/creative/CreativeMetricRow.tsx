import React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { AVAILABLE_METRICS, CREATIVE_BENCHMARKS } from "@/hooks/useCreativeMetricsConfig";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface CreativeMetricRowProps {
  metricId: string;
  value: number;
  isPrimary: boolean;
  benchmarkStatus?: "low" | "avg" | "high";
  isDragging?: boolean;
  impressions?: number;
}

const SMALL_SAMPLE_THRESHOLD = 50;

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
  impressions = 0,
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

  // Check if this is TSR with small sample
  const isTsrWithSmallSample = metricId === "tsr" && impressions < SMALL_SAMPLE_THRESHOLD;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-center gap-2 py-1 px-2 rounded-md text-sm",
        "hover:bg-muted/30 transition-colors group",
        isDragging && "opacity-50 bg-muted/50"
      )}
    >
      <button
        {...attributes}
        {...listeners}
        className="opacity-0 group-hover:opacity-60 hover:opacity-100 cursor-grab active:cursor-grabbing touch-none"
      >
        <GripVertical className="h-3 w-3 text-muted-foreground" />
      </button>
      <span className="flex-1 text-muted-foreground truncate text-xs">
        {getMetricLabel(metricId)}
      </span>
      <div className="flex items-center gap-1">
        <span
          className={cn(
            "font-medium tabular-nums text-xs",
            isPrimary && CREATIVE_BENCHMARKS[metricId] && benchmarkColors[benchmarkStatus]
          )}
        >
          {formatMetricValue(metricId, value)}
        </span>
        {isTsrWithSmallSample && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <AlertTriangle className="h-3 w-3 text-amber-500" />
              </TooltipTrigger>
              <TooltipContent side="left" className="max-w-[200px]">
                <p className="text-xs">
                  Amostra pequena ({impressions} impressões). 
                  O TSR pode não ser representativo.
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
    </div>
  );
}
