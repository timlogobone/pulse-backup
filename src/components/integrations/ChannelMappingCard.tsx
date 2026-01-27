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
import { Trash2, Save, GripVertical } from "lucide-react";
import { CHANNEL_OPTIONS, CHANNEL_CATEGORIES } from "@/lib/constants";
import { cn } from "@/lib/utils";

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
  mapping: ChannelMappingData;
  onChange: (data: Partial<ChannelMappingData>) => void;
  onSave: () => void;
  onDelete: () => void;
  isSaving?: boolean;
  isNew?: boolean;
}

export function ChannelMappingCard({
  mapping,
  onChange,
  onSave,
  onDelete,
  isSaving,
  isNew,
}: ChannelMappingCardProps) {
  const channelInfo = CHANNEL_OPTIONS.find((c) => c.value === mapping.channel);
  const categoryInfo = CHANNEL_CATEGORIES.find((c) => c.value === mapping.category);

  return (
    <Card className={cn(
      "transition-all",
      !mapping.is_active && "opacity-60",
      isNew && "border-primary/50 bg-primary/5"
    )}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab" />
            <span className="text-lg">{channelInfo?.icon || "❓"}</span>
            <CardTitle className="text-base">
              {channelInfo?.label || "Novo Canal"}
            </CardTitle>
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
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Canal</Label>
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
              <SelectTrigger>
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
          <div className="space-y-2">
            <Label>Categoria de Agregação</Label>
            <Select
              value={mapping.category}
              onValueChange={(v) => onChange({ category: v })}
            >
              <SelectTrigger>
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

        <div className="space-y-2">
          <Label>utm_source contém (separar por vírgula)</Label>
          <Textarea
            placeholder="fb, facebook, ig, instagram, meta"
            value={mapping.utm_source}
            onChange={(e) => onChange({ utm_source: e.target.value })}
            className="min-h-[60px] font-mono text-sm"
          />
        </div>

        <div className="space-y-2">
          <Label>utm_medium contém (separar por vírgula)</Label>
          <Textarea
            placeholder="cpc, paid, pago, ads"
            value={mapping.utm_medium}
            onChange={(e) => onChange({ utm_medium: e.target.value })}
            className="min-h-[60px] font-mono text-sm"
          />
        </div>

        <div className="flex justify-end">
          <Button onClick={onSave} disabled={isSaving} size="sm">
            <Save className="h-4 w-4 mr-1" />
            {isSaving ? "Salvando..." : "Salvar Regra"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
