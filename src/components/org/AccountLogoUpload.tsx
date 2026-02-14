import React, { useRef, useState, useCallback, useEffect } from "react";
import Cropper, { Area } from "react-easy-crop";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Camera, Loader2, ZoomIn, ZoomOut } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

interface AccountLogoUploadProps {
  accountId: string;
  logoUrl: string | null;
  accountName: string;
  size?: "xs" | "sm" | "md" | "lg";
  editable?: boolean;
  onUploaded?: (url: string) => void;
}

async function getCroppedImg(imageSrc: string, crop: Area): Promise<Blob> {
  const image = new Image();
  image.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = reject;
    image.src = imageSrc;
  });

  const canvas = document.createElement("canvas");
  const size = 256;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.drawImage(
    image,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    0,
    0,
    size,
    size
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Canvas empty"))),
      "image/png",
      0.9
    );
  });
}

const SIZE_MAP = {
  xs: { container: "h-6 w-6", text: "text-[9px]", rounded: "rounded-md" },
  sm: { container: "h-8 w-8", text: "text-[10px]", rounded: "rounded-lg" },
  md: { container: "h-14 w-14", text: "text-sm", rounded: "rounded-xl" },
  lg: { container: "h-20 w-20", text: "text-lg", rounded: "rounded-2xl" },
};

export function AccountLogoUpload({
  accountId,
  logoUrl,
  accountName,
  size = "md",
  editable = false,
  onUploaded,
}: AccountLogoUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [currentUrl, setCurrentUrl] = useState(logoUrl);

  useEffect(() => {
    setCurrentUrl(logoUrl);
  }, [logoUrl]);

  // Crop state
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);

  const sizeConfig = SIZE_MAP[size];

  const onCropComplete = useCallback((_: Area, croppedPixels: Area) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Selecione um arquivo de imagem");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Imagem deve ter no máximo 5MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setImageSrc(reader.result as string);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCropDialogOpen(true);
    };
    reader.readAsDataURL(file);

    // Reset input so same file can be selected again
    e.target.value = "";
  };

  const handleCropSave = async () => {
    if (!imageSrc || !croppedAreaPixels) return;

    setIsUploading(true);
    try {
      const croppedBlob = await getCroppedImg(imageSrc, croppedAreaPixels);
      const path = `${accountId}/logo.png`;

      const { error: uploadError } = await supabase.storage
        .from("account-logos")
        .upload(path, croppedBlob, {
          upsert: true,
          contentType: "image/png",
        });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("account-logos").getPublicUrl(path);

      const urlWithCache = `${publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from("ecommerce_accounts")
        .update({ logo_url: urlWithCache })
        .eq("id", accountId);

      if (updateError) throw updateError;

      setCurrentUrl(urlWithCache);
      onUploaded?.(urlWithCache);
      setCropDialogOpen(false);
      setImageSrc(null);
      toast.success("Logo atualizado!");
    } catch (err) {
      console.error("Upload error:", err);
      toast.error("Erro ao enviar logo");
    } finally {
      setIsUploading(false);
    }
  };

  const initials = accountName
    .split(" ")
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <>
      <div className="relative group flex-shrink-0">
        <div
          className={`${sizeConfig.container} ${sizeConfig.rounded} overflow-hidden flex items-center justify-center bg-primary/10 border border-border/50`}
        >
          {currentUrl ? (
            <img
              src={currentUrl}
              alt={accountName}
              className="h-full w-full object-cover"
              onError={() => setCurrentUrl(null)}
            />
          ) : (
            <span className={`${sizeConfig.text} font-bold text-primary`}>
              {initials}
            </span>
          )}
        </div>

        {editable && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                inputRef.current?.click();
              }}
              className={`absolute inset-0 flex items-center justify-center ${sizeConfig.rounded} bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer`}
            >
              <Camera className="h-3.5 w-3.5 text-white" />
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleFileSelect}
              onClick={(e) => e.stopPropagation()}
            />
          </>
        )}
      </div>

      {/* Crop Dialog */}
      <Dialog open={cropDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setCropDialogOpen(false);
          setImageSrc(null);
        }
      }}>
        <DialogContent className="sm:max-w-md" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle>Ajustar Logo</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Crop area */}
            <div className="relative w-full aspect-square bg-muted rounded-lg overflow-hidden">
              {imageSrc && (
                <Cropper
                  image={imageSrc}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  cropShape="round"
                  showGrid={false}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={onCropComplete}
                />
              )}
            </div>

            {/* Zoom control */}
            <div className="flex items-center gap-3 px-2">
              <ZoomOut className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <Slider
                value={[zoom]}
                min={1}
                max={3}
                step={0.05}
                onValueChange={(v) => setZoom(v[0])}
                className="flex-1"
              />
              <ZoomIn className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setCropDialogOpen(false);
                setImageSrc(null);
              }}
              disabled={isUploading}
            >
              Cancelar
            </Button>
            <Button onClick={handleCropSave} disabled={isUploading}>
              {isUploading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                "Salvar Logo"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
