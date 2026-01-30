import React, { useCallback, useEffect, useState } from "react";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Creative } from "@/hooks/useCreativeRadar";
import { AlertCircle, Loader2, Play } from "lucide-react";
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
  accountId,
  isOpen,
  fallbackIcon: FallbackIcon,
  fillContainer = false,
}: CreativeMediaContentProps) {
  const isVideo = creative.format === "video";
  const hasVideoSource = isVideo && !!creative.video_source_url;

  const [videoError, setVideoError] = useState(false);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  useEffect(() => {
    setVideoError(false);
    setPreviewHtml(null);
    setPreviewError(null);
    setIsLoadingPreview(false);
  }, [creative.ad_id]);

  const loadPreview = useCallback(async () => {
    if (!accountId) {
      setPreviewError("Conta não selecionada.");
      return;
    }

    setIsLoadingPreview(true);
    setPreviewError(null);

    try {
      const { data, error } = await supabase.functions.invoke("meta-ad-preview", {
        body: {
          accountId,
          adId: creative.ad_id,
          adFormat: "MOBILE_FEED_STANDARD",
        },
      });

      if (error) throw error;
      if (!data?.success) {
        throw new Error(data?.details || data?.error || "Falha ao carregar preview");
      }

      setPreviewHtml(String(data.previewHtml));
    } catch (e) {
      setPreviewError(e instanceof Error ? e.message : "Falha ao carregar preview");
    } finally {
      setIsLoadingPreview(false);
    }
  }, [accountId, creative.ad_id]);

  // Auto-load preview on open when we don't have a direct mp4 source
  useEffect(() => {
    if (!isOpen) return;
    if (!isVideo) return;
    if (hasVideoSource && !videoError) return;
    if (previewHtml || isLoadingPreview) return;

    void loadPreview();
  }, [isOpen, isVideo, hasVideoSource, videoError, previewHtml, isLoadingPreview, loadPreview]);

  // Wrapper component for fill mode vs aspect ratio mode
  const MediaWrapper = ({ children, ratio = 16 / 9 }: { children: React.ReactNode; ratio?: number }) => {
    if (fillContainer) {
      return <div className="w-full h-full flex items-center justify-center">{children}</div>;
    }
    return <AspectRatio ratio={ratio}>{children}</AspectRatio>;
  };

  // 1) Native mp4 player if available
  if (isVideo && hasVideoSource && !videoError && !previewHtml) {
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

  // 2) Video fallback: render Meta preview inside an iframe
  if (isVideo) {
    if (previewHtml) {
      // When fillContainer is true, we let the iframe size naturally and the parent handles overflow
      // The Meta preview has its own fixed dimensions, so we just center it
      return (
        <div 
          className={cn(
            "flex items-center justify-center",
            fillContainer ? "w-full h-full" : ""
          )} 
          style={fillContainer ? {} : { minHeight: 400, maxHeight: "70vh" }}
        >
          <iframe
            title={creative.ad_name}
            className="rounded-sm"
            style={{ 
              width: 320, 
              height: 580,
              maxWidth: "100%",
              border: "none"
            }}
            srcDoc={previewHtml}
            sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          />
        </div>
      );
    }

    // Loading / error state with thumbnail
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

          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60">
            {isLoadingPreview ? (
              <>
                <Loader2 className="h-12 w-12 text-white animate-spin mb-4" />
                <p className="text-white/80 text-sm">Carregando preview...</p>
              </>
            ) : previewError ? (
              <>
                <div className="bg-white/20 backdrop-blur-sm rounded-full p-6 mb-4">
                  <AlertCircle className="h-12 w-12 text-white" />
                </div>
                <p className="text-white/80 text-sm text-center px-4">Erro ao carregar preview</p>
                <p className="text-white/60 text-xs text-center px-4 mt-1 max-w-xs">{previewError}</p>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={loadPreview}
                  className="mt-4 gap-2"
                >
                  Tentar novamente
                </Button>
              </>
            ) : (
              <>
                <div className="bg-white/20 backdrop-blur-sm rounded-full p-6 mb-4">
                  <Play className="h-12 w-12 text-white" fill="white" />
                </div>
                <p className="text-white/80 text-sm text-center px-4">Carregando preview do anúncio...</p>
              </>
            )}
          </div>
        </div>
      </MediaWrapper>
    );
  }

  // 3) Image
  if (creative.thumbnail_url) {
    return (
      <MediaWrapper ratio={1}>
        <img 
          src={creative.thumbnail_url} 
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
