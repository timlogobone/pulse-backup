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
}

export function CreativeMediaContent({
  creative,
  accountId,
  isOpen,
  fallbackIcon: FallbackIcon,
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

  // 1) Native mp4 player if available
  if (isVideo && hasVideoSource && !videoError && !previewHtml) {
    return (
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
    );
  }

  // 2) Video fallback: render Meta preview inside an iframe
  if (isVideo) {
    // When preview is loaded, let iframe take natural height (Meta previews are usually vertical)
    if (previewHtml) {
      return (
        <div className="w-full flex items-center justify-center" style={{ minHeight: 400, maxHeight: "70vh" }}>
          <iframe
            title={creative.ad_name}
            className="w-full h-full rounded-sm"
            style={{ minHeight: 400, maxHeight: "70vh" }}
            srcDoc={previewHtml}
            sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          />
        </div>
      );
    }

    // Loading / error state with thumbnail
    return (
      <AspectRatio ratio={16 / 9}>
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
      </AspectRatio>
    );
  }

  // 3) Image
  if (creative.thumbnail_url) {
    return (
      <AspectRatio ratio={1}>
        <img src={creative.thumbnail_url} alt={creative.ad_name} className="w-full h-full object-contain" />
      </AspectRatio>
    );
  }

  // 4) No media
  return (
    <AspectRatio ratio={1}>
      <div className="w-full h-full flex items-center justify-center bg-muted">
        <FallbackIcon className="h-16 w-16 text-muted-foreground/50" />
        <span className="absolute bottom-4 text-sm text-muted-foreground">Thumbnail não disponível</span>
      </div>
    </AspectRatio>
  );
}
