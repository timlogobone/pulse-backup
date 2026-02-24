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

  // Convert old embed URL to modern plugins format on-the-fly
  const resolvedVideoUrl = (() => {
    const url = creative.video_source_url;
    if (!url) return url;
    if (url.includes("facebook.com/video/embed")) {
      const match = url.match(/video_id=(\d+)/);
      if (match) {
        return `https://www.facebook.com/plugins/video.php?href=https://www.facebook.com/facebook/videos/${match[1]}/&show_text=false&autoplay=false`;
      }
    }
    return url;
  })();

  const isFacebookEmbed = isVideo && (
    resolvedVideoUrl?.includes("facebook.com/plugins/video")
  );
  const isDirectVideo = isVideo && hasVideoSource && !isFacebookEmbed;

  // 1a) Facebook embed player — modal (height-based, no cropping)
  if (isFacebookEmbed && !videoError && fillContainer) {
    return (
      <div className="w-full h-full bg-black flex items-center justify-center overflow-hidden">
        <iframe
          src={resolvedVideoUrl!}
          className="h-full border-0"
          style={{ aspectRatio: "9/16" }}
          allow="autoplay; fullscreen"
          allowFullScreen
          scrolling="no"
          title={creative.ad_name}
          onError={() => setVideoError(true)}
        />
      </div>
    );
  }

  // 1b) Facebook embed player — card view (height-based sizing)
  if (isFacebookEmbed && !videoError) {
    return (
      <div className="relative w-full flex items-center justify-center bg-black" style={{ height: "420px" }}>
        <iframe
          src={resolvedVideoUrl!}
          className="h-full border-0"
          style={{ aspectRatio: "9/16" }}
          allow="autoplay; fullscreen"
          allowFullScreen
          scrolling="no"
          title={creative.ad_name}
          onError={() => setVideoError(true)}
        />
      </div>
    );
  }

  // 1b) Native mp4 player for videos with direct source
  if (isDirectVideo && !videoError) {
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

  // 2) Video without source - show thumbnail full size with play overlay
  if (isVideo) {
    const thumbSrc = creative.thumbnail_url || creative.image_url;
    if (fillContainer) {
      return (
        <div className="relative w-full h-full flex items-center justify-center bg-black">
          {thumbSrc ? (
            <img 
              src={thumbSrc} 
              alt={creative.ad_name} 
              className="max-w-full max-h-full object-contain"
              style={{ minHeight: 0 }}
            />
          ) : (
            <Play className="h-16 w-16 text-muted-foreground/50" />
          )}
          <div className="absolute bottom-3 left-3 right-3 flex items-center gap-2 bg-black/60 backdrop-blur-sm rounded-lg px-3 py-2">
            <Play className="h-4 w-4 text-white/80 shrink-0" />
            <p className="text-white/80 text-xs">Vídeo sem source .mp4. Exibindo thumbnail.</p>
          </div>
        </div>
      );
    }
    return (
      <MediaWrapper>
        <div className="relative w-full h-full bg-black">
          {thumbSrc ? (
            <img 
              src={thumbSrc} 
              alt={creative.ad_name} 
              className="w-full h-full object-contain" 
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-muted">
              <Play className="h-16 w-16 text-muted-foreground/50" />
            </div>
          )}
          <div className="absolute bottom-3 left-3 right-3 flex items-center gap-2 bg-black/60 backdrop-blur-sm rounded-lg px-3 py-2">
            <Play className="h-4 w-4 text-white/80 shrink-0" />
            <p className="text-white/80 text-xs">Vídeo sem source .mp4. Exibindo thumbnail.</p>
          </div>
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
