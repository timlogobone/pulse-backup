import React, { useState } from "react";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import type { Creative } from "@/hooks/useCreativeRadar";
import { Play } from "lucide-react";
import { cn } from "@/lib/utils";

type IconComp = React.ComponentType<{ className?: string }>;

interface CreativeMediaContentProps {
  creative: Creative;
  accountId?: string;
  isOpen?: boolean;
  fallbackIcon: IconComp;
  /** When true, fills the parent container instead of using fixed aspect ratios */
  fillContainer?: boolean;
}

export function CreativeMediaContent({
  creative,
  isOpen,
  fallbackIcon: FallbackIcon,
  fillContainer = false,
}: CreativeMediaContentProps) {
  const isVideo = creative.format === "video";
  const hasVideoSource = isVideo && !!creative.video_source_url;
  const [videoError, setVideoError] = useState(false);

  // Reset error when creative changes
  React.useEffect(() => {
    setVideoError(false);
  }, [creative.ad_id]);

  // Wrapper component for fill mode vs aspect ratio mode
  const MediaWrapper = ({ children, ratio = 16 / 9 }: { children: React.ReactNode; ratio?: number }) => {
    if (fillContainer) {
      return <div className="w-full h-full flex items-center justify-center">{children}</div>;
    }
    return <AspectRatio ratio={ratio}>{children}</AspectRatio>;
  };

  // 1) Native mp4 player for videos
  if (isVideo && hasVideoSource && !videoError) {
    return (
      <MediaWrapper>
        <video
          controls
          autoPlay
          playsInline
          className={cn("object-contain", fillContainer ? "max-w-full max-h-full" : "w-full h-full")}
          poster={creative.thumbnail_url || undefined}
          onError={() => setVideoError(true)}
        >
          <source src={creative.video_source_url!} type="video/mp4" />
          Seu navegador não suporta vídeo HTML5.
        </video>
      </MediaWrapper>
    );
  }

  // 2) Video without source - show thumbnail with play icon
  if (isVideo) {
    return (
      <MediaWrapper>
        <div className="relative w-full h-full">
          {creative.thumbnail_url ? (
            <img src={creative.thumbnail_url} alt={creative.ad_name} className="w-full h-full object-contain" />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-muted">
              <Play className="h-16 w-16 text-muted-foreground/50" />
            </div>
          )}
          {videoError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60">
              <div className="bg-white/20 backdrop-blur-sm rounded-full p-6 mb-4">
                <Play className="h-12 w-12 text-white" />
              </div>
              <p className="text-white/80 text-sm text-center px-4">Vídeo indisponível</p>
              <p className="text-white/60 text-xs text-center px-4 mt-1">A URL do vídeo pode ter expirado. Re-sincronize os criativos.</p>
            </div>
          )}
        </div>
      </MediaWrapper>
    );
  }

  // 3) Image - use image_url (full size) or fallback to thumbnail_url
  const imageSource = creative.image_url || creative.thumbnail_url;
  if (imageSource) {
    return (
      <MediaWrapper ratio={1}>
        <img 
          src={imageSource} 
          alt={creative.ad_name} 
          className={cn("object-contain", fillContainer ? "max-w-full max-h-full" : "w-full h-full")} 
        />
      </MediaWrapper>
    );
  }

  // 4) No media
  return (
    <MediaWrapper ratio={1}>
      <div className="w-full h-full flex items-center justify-center bg-muted relative">
        <FallbackIcon className="h-16 w-16 text-muted-foreground/50" />
        <span className="absolute bottom-4 text-sm text-muted-foreground">Thumbnail não disponível</span>
      </div>
    </MediaWrapper>
  );
}
