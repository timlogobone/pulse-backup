import React, { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Camera, Loader2 } from "lucide-react";

interface AccountLogoUploadProps {
  accountId: string;
  logoUrl: string | null;
  accountName: string;
  size?: "sm" | "md";
  editable?: boolean;
  onUploaded?: (url: string) => void;
}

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

  const sizeClasses = size === "sm" ? "h-10 w-10" : "h-14 w-14";
  const iconSize = size === "sm" ? "h-5 w-5" : "h-6 w-6";

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Selecione um arquivo de imagem");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error("Imagem deve ter no máximo 2MB");
      return;
    }

    setIsUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `${accountId}/logo.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("account-logos")
        .upload(path, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("account-logos")
        .getPublicUrl(path);

      const urlWithCache = `${publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from("ecommerce_accounts")
        .update({ logo_url: urlWithCache })
        .eq("id", accountId);

      if (updateError) throw updateError;

      setCurrentUrl(urlWithCache);
      onUploaded?.(urlWithCache);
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
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="relative group">
      <div
        className={`${sizeClasses} rounded-xl overflow-hidden flex items-center justify-center bg-primary/10 border border-border/50`}
      >
        {isUploading ? (
          <Loader2 className={`${iconSize} animate-spin text-muted-foreground`} />
        ) : currentUrl ? (
          <img
            src={currentUrl}
            alt={accountName}
            className="h-full w-full object-cover"
            onError={() => setCurrentUrl(null)}
          />
        ) : (
          <span className="text-sm font-bold text-primary">{initials}</span>
        )}
      </div>

      {editable && !isUploading && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
            className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
          >
            <Camera className="h-4 w-4 text-white" />
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleUpload}
            onClick={(e) => e.stopPropagation()}
          />
        </>
      )}
    </div>
  );
}
