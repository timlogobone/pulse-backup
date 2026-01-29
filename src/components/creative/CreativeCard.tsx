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

  const isVideo = creative.format === "video";

  return (
    <Card className="bg-card border-border/50 hover:border-primary/30 transition-all duration-200 hover:shadow-lg overflow-hidden group">
      <CardContent className="p-0">
        {/* Thumbnail - larger, full width at top */}
        <div 
          className="relative aspect-square w-full cursor-pointer overflow-hidden bg-muted"
          onClick={() => onMediaClick?.(creative)}
        >
          {creative.thumbnail_url ? (
            <img
              src={creative.thumbnail_url}
              alt={creative.ad_name}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-muted">
              <FormatIcon className="h-12 w-12 text-muted-foreground/40" />
            </div>
          )}
          
          {/* Video play overlay */}
          {isVideo && (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              <div className="bg-white/20 backdrop-blur-sm rounded-full p-4">
                <Play className="h-8 w-8 text-white" fill="white" />
              </div>
            </div>
          )}
          
          {/* Format badge overlay */}
          <div className="absolute top-2 left-2">
            <Badge
              variant="secondary"
              className="text-[10px] px-2 py-0.5 bg-black/60 text-white backdrop-blur-sm border-0"
            >
              {creative.format || "image"}
            </Badge>
          </div>

          {/* Template tag if exists */}
          {creative.template_tag && (
            <div className="absolute top-2 right-2">
              <Badge
                variant="outline"
                className="text-[10px] px-2 py-0.5 bg-black/60 text-white backdrop-blur-sm border-white/20"
              >
                {creative.template_tag}
              </Badge>
            </div>
          )}
        </div>

        {/* Content section */}
        <div className="p-4 space-y-3">
          {/* Ad name - 2 lines allowed */}
          <div className="space-y-1">
            <h4 
              className="font-medium text-sm leading-tight line-clamp-2 min-h-[2.5rem]" 
              title={creative.ad_name}
            >
              {creative.ad_name}
            </h4>
            {/* Adset name */}
            <p 
              className="text-xs text-muted-foreground truncate" 
              title={creative.adset_name}
            >
              {creative.adset_name}
            </p>
            {/* Campaign name */}
            <p 
              className="text-xs text-muted-foreground/60 truncate" 
              title={creative.campaign_name}
            >
              {creative.campaign_name}
            </p>
          </div>

          {/* Metrics list with drag-and-drop */}
          <div className="pt-3 border-t border-border/50">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext items={metricOrder} strategy={verticalListSortingStrategy}>
                <div className="space-y-1">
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
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
