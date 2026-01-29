import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Play, Image as ImageIcon, Layers, AlertCircle } from "lucide-react";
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
  const [videoError, setVideoError] = useState(false);
  
  // Reset video error state when creative changes
  useEffect(() => {
    setVideoError(false);
  }, [creative?.ad_id]);
  
  if (!creative) return null;

  const FormatIcon = formatIcons[creative.format as keyof typeof formatIcons] || ImageIcon;
  const isVideo = creative.format === "video";
  const hasVideoSource = isVideo && creative.video_source_url && !videoError;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl p-0 overflow-hidden">
        <DialogHeader className="p-4 border-b border-border">
          <DialogTitle className="flex items-center gap-2 text-sm font-medium pr-8">
            <FormatIcon className="h-4 w-4 text-muted-foreground" />
            <span className="truncate flex-1">{creative.ad_name}</span>
            <Badge variant="outline" className="text-xs shrink-0">
              {creative.format || "image"}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="relative bg-black">
          {hasVideoSource ? (
            // Native video player when source is available
            <AspectRatio ratio={16 / 9}>
              <video
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain"
                poster={creative.thumbnail_url || undefined}
                onError={() => setVideoError(true)}
              >
                <source src={creative.video_source_url!} type="video/mp4" />
                Seu navegador não suporta vídeo HTML5.
              </video>
            </AspectRatio>
          ) : isVideo ? (
            // Video thumbnail with play overlay (no source available)
            <AspectRatio ratio={16 / 9}>
              <div className="relative w-full h-full">
                {creative.thumbnail_url ? (
                  <img
                    src={creative.thumbnail_url}
                    alt={creative.ad_name}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-muted">
                    <Play className="h-16 w-16 text-muted-foreground/50" />
                  </div>
                )}
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60">
                  <div className="bg-white/20 backdrop-blur-sm rounded-full p-6 mb-4">
                    {videoError ? (
                      <AlertCircle className="h-12 w-12 text-white" />
                    ) : (
                      <Play className="h-12 w-12 text-white" fill="white" />
                    )}
                  </div>
                  <p className="text-white/80 text-sm text-center px-4">
                    {videoError ? "Erro ao carregar vídeo" : "Preview do vídeo"}
                  </p>
                  <p className="text-white/60 text-xs text-center px-4 mt-1">
                    {videoError 
                      ? "A URL do vídeo pode ter expirado. Sincronize novamente os criativos."
                      : "Para assistir o vídeo completo, sincronize os criativos ou acesse o Gerenciador de Anúncios"
                    }
                  </p>
                </div>
              </div>
            </AspectRatio>
          ) : creative.thumbnail_url ? (
            // Image display
            <AspectRatio ratio={1}>
              <img
                src={creative.thumbnail_url}
                alt={creative.ad_name}
                className="w-full h-full object-contain"
              />
            </AspectRatio>
          ) : (
            // No media available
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

        <div className="p-4 space-y-4">
          {/* Ad hierarchy */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="space-y-1">
              <span className="text-muted-foreground text-xs">Conjunto de Anúncio</span>
              <p className="font-medium truncate" title={creative.adset_name}>
                {creative.adset_name || "—"}
              </p>
            </div>
            <div className="space-y-1">
              <span className="text-muted-foreground text-xs">Campanha</span>
              <p className="font-medium truncate" title={creative.campaign_name}>
                {creative.campaign_name || "—"}
              </p>
            </div>
          </div>

          {/* Metrics grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-border">
            <div className="text-center">
              <span className="text-xs text-muted-foreground block mb-1">Investimento</span>
              <p className="font-semibold tabular-nums text-lg">
                {new Intl.NumberFormat("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                }).format(creative.spend)}
              </p>
            </div>
            <div className="text-center">
              <span className="text-xs text-muted-foreground block mb-1">Compras</span>
              <p className="font-semibold tabular-nums text-lg">{creative.purchases}</p>
            </div>
            <div className="text-center">
              <span className="text-xs text-muted-foreground block mb-1">ROAS</span>
              <p className={cn(
                "font-semibold tabular-nums text-lg",
                creative.roas >= 3 ? "text-green-400" : creative.roas < 1.5 ? "text-red-400" : ""
              )}>
                {creative.roas.toFixed(2)}x
              </p>
            </div>
            <div className="text-center">
              <span className="text-xs text-muted-foreground block mb-1">CTR Link</span>
              <p className="font-semibold tabular-nums text-lg">{creative.ctr_link.toFixed(2)}%</p>
            </div>
          </div>

          {/* Additional metrics row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-border">
            <div className="text-center">
              <span className="text-xs text-muted-foreground block mb-1">Receita</span>
              <p className="font-medium tabular-nums">
                {new Intl.NumberFormat("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }).format(creative.revenue)}
              </p>
            </div>
            <div className="text-center">
              <span className="text-xs text-muted-foreground block mb-1">Impressões</span>
              <p className="font-medium tabular-nums">{creative.impressions.toLocaleString("pt-BR")}</p>
            </div>
            <div className="text-center">
              <span className="text-xs text-muted-foreground block mb-1">Cliques no Link</span>
              <p className="font-medium tabular-nums">{creative.link_clicks.toLocaleString("pt-BR")}</p>
            </div>
            <div className="text-center">
              <span className="text-xs text-muted-foreground block mb-1">TSR</span>
              <p className="font-medium tabular-nums">{creative.tsr.toFixed(1)}%</p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
