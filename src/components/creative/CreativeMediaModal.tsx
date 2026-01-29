import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Play, Image as ImageIcon, Layers, X } from "lucide-react";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { Creative } from "@/hooks/useCreativeRadar";
import { cn } from "@/lib/utils";

interface CreativeMediaModalProps {
  isOpen: boolean;
  onClose: () => void;
  creative: Creative | null;
}

const formatIcons = {
  video: Play,
  image: ImageIcon,
  carousel: Layers,
};

export function CreativeMediaModal({ isOpen, onClose, creative }: CreativeMediaModalProps) {
  if (!creative) return null;

  const FormatIcon = formatIcons[creative.format as keyof typeof formatIcons] || ImageIcon;
  const isVideo = creative.format === "video";

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden">
        <DialogHeader className="p-4 border-b border-border">
          <DialogTitle className="flex items-center gap-2 text-sm font-medium pr-8">
            <FormatIcon className="h-4 w-4 text-muted-foreground" />
            <span className="truncate">{creative.ad_name}</span>
            <Badge variant="outline" className="ml-auto text-xs">
              {creative.format || "image"}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="relative bg-black">
          {creative.thumbnail_url ? (
            <AspectRatio ratio={1}>
              <img
                src={creative.thumbnail_url}
                alt={creative.ad_name}
                className="w-full h-full object-contain"
              />
              {isVideo && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="bg-black/60 rounded-full p-4">
                    <Play className="h-12 w-12 text-white" fill="white" />
                  </div>
                </div>
              )}
            </AspectRatio>
          ) : (
            <AspectRatio ratio={1}>
              <div className="w-full h-full flex items-center justify-center bg-muted">
                <FormatIcon className="h-16 w-16 text-muted-foreground/50" />
                <span className="absolute bottom-4 text-sm text-muted-foreground">
                  Thumbnail não disponível
                </span>
              </div>
            </AspectRatio>
          )}
        </div>

        <div className="p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground">Campanha</span>
              <p className="font-medium truncate" title={creative.campaign_name}>
                {creative.campaign_name}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">Conjunto</span>
              <p className="font-medium truncate" title={creative.adset_name}>
                {creative.adset_name}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3 pt-3 border-t border-border">
            <div className="text-center">
              <span className="text-xs text-muted-foreground">Investimento</span>
              <p className="font-medium tabular-nums">
                {new Intl.NumberFormat("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                }).format(creative.spend)}
              </p>
            </div>
            <div className="text-center">
              <span className="text-xs text-muted-foreground">Compras</span>
              <p className="font-medium tabular-nums">{creative.purchases}</p>
            </div>
            <div className="text-center">
              <span className="text-xs text-muted-foreground">ROAS</span>
              <p className={cn(
                "font-medium tabular-nums",
                creative.roas >= 3 ? "text-green-400" : creative.roas < 1.5 ? "text-red-400" : ""
              )}>
                {creative.roas.toFixed(2)}x
              </p>
            </div>
            <div className="text-center">
              <span className="text-xs text-muted-foreground">CTR Link</span>
              <p className="font-medium tabular-nums">{creative.ctr_link.toFixed(2)}%</p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
