import React from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Play, Image as ImageIcon, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import { Creative } from "@/hooks/useCreativeRadar";
import { CreativeMetricRow } from "./CreativeMetricRow";
import { CREATIVE_BENCHMARKS } from "@/hooks/useCreativeMetricsConfig";

interface CreativeCardProps {
  creative: Creative;
  metricOrder: string[];
  primaryMetric: string;
  onReorder: (newOrder: string[]) => void;
  getBenchmarkStatus: (metricId: string, value: number) => "low" | "avg" | "high";
  onMediaClick?: (creative: Creative) => void;
}

const formatIcons = {
  video: Play,
  image: ImageIcon,
  carousel: Layers,
};

export function CreativeCard({
  creative,
  metricOrder,
  primaryMetric,
  onReorder,
  getBenchmarkStatus,
  onMediaClick,
}: CreativeCardProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = metricOrder.indexOf(active.id as string);
      const newIndex = metricOrder.indexOf(over.id as string);
      const newOrder = arrayMove(metricOrder, oldIndex, newIndex);
      onReorder(newOrder);
    }
  };

  const FormatIcon = formatIcons[creative.format as keyof typeof formatIcons] || ImageIcon;

  const getMetricValue = (metricId: string): number => {
    const key = metricId as keyof Creative;
    const value = creative[key];
    return typeof value === "number" ? value : 0;
  };

  return (
    <Card className="bg-card border-border/50 hover:border-border transition-colors">
      <CardContent className="p-4">
        {/* Header with name and format badge */}
        <div className="flex items-start gap-3 mb-3">
          {/* Thumbnail with click handler */}
          <div 
            className="relative w-16 h-16 rounded-lg overflow-hidden bg-muted flex-shrink-0 cursor-pointer group"
            onClick={() => onMediaClick?.(creative)}
          >
            {creative.thumbnail_url ? (
              <img
                src={creative.thumbnail_url}
                alt={creative.ad_name}
                className="w-full h-full object-cover transition-transform group-hover:scale-105"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <FormatIcon className="h-6 w-6 text-muted-foreground" />
              </div>
            )}
            {/* Play overlay for videos */}
            {creative.format === 'video' && (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Play className="h-6 w-6 text-white" fill="white" />
              </div>
            )}
            {/* Format overlay */}
            <div className="absolute bottom-1 right-1">
              <Badge
                variant="secondary"
                className="text-[9px] px-1 py-0 bg-background/80 backdrop-blur-sm"
              >
                {creative.format || "image"}
              </Badge>
            </div>
          </div>

          {/* Name and campaign */}
          <div className="flex-1 min-w-0">
            <h4 className="font-medium text-sm truncate" title={creative.ad_name}>
              {creative.ad_name}
            </h4>
            <p className="text-xs text-muted-foreground truncate" title={creative.campaign_name}>
              {creative.campaign_name}
            </p>
            {creative.template_tag && (
              <Badge variant="outline" className="text-[9px] mt-1">
                {creative.template_tag}
              </Badge>
            )}
          </div>
        </div>

        {/* Metrics list with drag-and-drop */}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={metricOrder} strategy={verticalListSortingStrategy}>
            <div className="space-y-0.5">
              {metricOrder.map((metricId) => {
                const value = getMetricValue(metricId);
                const isPrimary = metricId === primaryMetric;
                const status = isPrimary && CREATIVE_BENCHMARKS[metricId]
                  ? getBenchmarkStatus(metricId, value)
                  : "avg";

                return (
                  <CreativeMetricRow
                    key={metricId}
                    metricId={metricId}
                    value={value}
                    isPrimary={isPrimary}
                    benchmarkStatus={status}
                  />
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
      </CardContent>
    </Card>
  );
}
