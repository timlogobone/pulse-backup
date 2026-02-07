import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Trash2, Save, GripVertical, Eye } from "lucide-react";
import { CHANNEL_OPTIONS, CHANNEL_CATEGORIES, formatNumber } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { UtmDiscoveredRow } from "./UtmDiscoveredTable";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export interface ChannelMappingData {
  id?: string;
  channel: string;
  category: string;
  utm_source: string;
  utm_medium: string;
  is_active: boolean;
  priority?: number;
}

interface ChannelMappingCardProps {
  id?: string;
  mapping: ChannelMappingData;
  position: number;
  matchingUtms: UtmDiscoveredRow[];
  onChange: (data: Partial<ChannelMappingData>) => void;
  onSave: () => void;
  onDelete: () => void;
  isSaving?: boolean;
  isNew?: boolean;
}

export function ChannelMappingCard({
  id,
  mapping,
  position,
  matchingUtms,
  onChange,
  onSave,
  onDelete,
  isSaving,
  isNew,
}: ChannelMappingCardProps) {
  const [showPreview, setShowPreview] = React.useState(false);
  const [showOnlyUnmapped, setShowOnlyUnmapped] = React.useState(true);
  const channelInfo = CHANNEL_OPTIONS.find((c) => c.value === mapping.channel);
  const categoryInfo = CHANNEL_CATEGORIES.find((c) => c.value === mapping.category);

  // Separate unmapped UTMs from all matching UTMs
  const unmappedMatchingUtms = matchingUtms.filter(
    utm => !utm.assigned_channel || utm.assigned_channel === "other"
  );
  const displayUtms = showOnlyUnmapped ? unmappedMatchingUtms : matchingUtms;
  const totalMatchedSessions = matchingUtms.reduce((sum, u) => sum + u.sessions_count, 0);
  const unmappedSessions = unmappedMatchingUtms.reduce((sum, u) => sum + u.sessions_count, 0);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: mapping.id!,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div 
      ref={setNodeRef} 
      style={style}
      id={id}
      className={cn(
        "transition-opacity",
        isDragging && "opacity-50"
      )}
    >
      <Card 
        className={cn(
          "transition-all",
          !mapping.is_active && "opacity-60",
          isNew && "border-primary/50 bg-primary/5"
        )}
      >
        <CardHeader className="p-4 pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                {...attributes}
                {...listeners}
                className="cursor-grab active:cursor-grabbing touch-none p-1 -ml-1 hover:bg-muted rounded"
              >
                <GripVertical className="h-4 w-4 text-muted-foreground" />
              </button>
              <Badge variant="outline" className="text-xs font-mono">
                #{position}
              </Badge>
              <span className="text-lg">{channelInfo?.icon || "❓"}</span>
              <CardTitle className="text-base">
                {channelInfo?.label || "Novo Canal"}
              </CardTitle>
              {matchingUtms.length > 0 && (
                <Badge 
                  variant={unmappedMatchingUtms.length > 0 ? "destructive" : "secondary"} 
                  className="ml-2 text-xs"
                >
                  {unmappedMatchingUtms.length > 0 
                    ? `${unmappedMatchingUtms.length} não mapeadas`
                    : `${matchingUtms.length} UTMs mapeadas`
                  }
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Label htmlFor={`active-${mapping.id}`} className="text-xs text-muted-foreground">
                  Ativo
                </Label>
                <Switch
                  id={`active-${mapping.id}`}
                  checked={mapping.is_active}
                  onCheckedChange={(v) => onChange({ is_active: v })}
                />
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={onDelete}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-4 pt-0 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Canal</Label>
              <Select
                value={mapping.channel}
                onValueChange={(v) => {
                  const newChannel = CHANNEL_OPTIONS.find((c) => c.value === v);
                  onChange({ 
                    channel: v, 
                    category: newChannel?.defaultCategory || mapping.category 
                  });
                }}
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CHANNEL_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.icon} {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Categoria de Agregação</Label>
              <Select
                value={mapping.category}
                onValueChange={(v) => onChange({ category: v })}
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CHANNEL_CATEGORIES.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      <div className="flex items-center gap-2">
                        <div className={cn("h-2 w-2 rounded-full", cat.color)} />
                        {cat.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {categoryInfo?.description}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">utm_source contém (separar por vírgula)</Label>
              <Textarea
                placeholder="fb, facebook, ig, instagram, meta"
                value={mapping.utm_source}
                onChange={(e) => onChange({ utm_source: e.target.value })}
                className="min-h-[60px] font-mono text-sm resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">utm_medium contém (separar por vírgula)</Label>
              <Textarea
                placeholder="cpc, paid, pago, ads"
                value={mapping.utm_medium}
                onChange={(e) => onChange({ utm_medium: e.target.value })}
                className="min-h-[60px] font-mono text-sm resize-none"
              />
            </div>
          </div>

          {matchingUtms.length > 0 && (
            <Collapsible open={showPreview} onOpenChange={setShowPreview}>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm" className="w-full justify-start text-muted-foreground hover:text-foreground h-8">
                  <Eye className="h-4 w-4 mr-2" />
                  {showPreview ? "Ocultar" : "Visualizar"} UTMs capturadas
                  <Badge variant="outline" className="ml-2 text-xs">
                    {unmappedMatchingUtms.length} não mapeadas / {matchingUtms.length} total
                  </Badge>
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-2">
                <div className="bg-muted/50 rounded-lg p-3 max-h-[150px] overflow-auto">
                  {/* Toggle filter */}
                  <div className="flex items-center justify-between mb-2 pb-2 border-b border-border/50">
                    <span className="text-xs text-muted-foreground">
                      {showOnlyUnmapped 
                        ? `Mostrando ${unmappedMatchingUtms.length} UTMs não mapeadas`
                        : `Mostrando todas ${matchingUtms.length} UTMs`
                      }
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 text-xs px-2"
                      onClick={() => setShowOnlyUnmapped(!showOnlyUnmapped)}
                    >
                      {showOnlyUnmapped ? "Mostrar Todas" : "Apenas Não Mapeadas"}
                    </Button>
                  </div>
                  
                  {displayUtms.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-2">
                      ✅ Todas as UTMs correspondentes já estão mapeadas!
                    </p>
                  ) : (
                    <>
                      <div className="grid grid-cols-4 gap-2 text-xs font-medium text-muted-foreground mb-2">
                        <span>Source</span>
                        <span>Medium</span>
                        <span className="text-right">Sessões</span>
                        <span className="text-right">Status</span>
                      </div>
                      {displayUtms.slice(0, 10).map((utm) => {
                        const isMapped = utm.assigned_channel && utm.assigned_channel !== "other";
                        return (
                          <div key={utm.id} className="grid grid-cols-4 gap-2 text-sm py-1 border-t border-border/50">
                            <span className="font-mono truncate">{utm.utm_source || "(not set)"}</span>
                            <span className="font-mono truncate">{utm.utm_medium || "(not set)"}</span>
                            <span className="text-right tabular-nums">{formatNumber(utm.sessions_count)}</span>
                            <span className="text-right">
                              {isMapped ? (
                                <Badge variant="secondary" className="text-xs h-5">
                                  ✓
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-xs h-5 border-warning text-warning">
                                  Novo
                                </Badge>
                              )}
                            </span>
                          </div>
                        );
                      })}
                      {displayUtms.length > 10 && (
                        <p className="text-xs text-muted-foreground mt-2 text-center">
                          + {displayUtms.length - 10} outras UTMs
                        </p>
                      )}
                    </>
                  )}
                </div>
              </CollapsibleContent>
            </Collapsible>
          )}

          <div className="flex justify-end pt-1">
            <Button onClick={onSave} disabled={isSaving} size="sm" className="h-8">
              <Save className="h-4 w-4 mr-1" />
              {isSaving ? "Salvando..." : "Salvar Regra"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
