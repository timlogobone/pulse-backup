import React, { useState, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Upload, ImageIcon, Check, AlertTriangle, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { MONTH_NAMES } from "@/lib/constants";
import { MonthDriver, calculateMetricsFromDrivers } from "@/hooks/useMonthDrivers";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface ExtractedMonth {
  month: number;
  retention_rate: number | null;
  approval_rate: number | null;
  conv_rate: number | null;
  ticket: number | null;
  cps_media: number | null;
  spend_media: number | null;
  spend_grupos: number | null;
  spend_impulso: number | null;
  sessions_organic: number | null;
}

interface PlanningImageImportProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (drivers: Partial<MonthDriver>[]) => void;
  existingDrivers?: MonthDriver[];
}

const DRIVER_LABELS: Record<string, string> = {
  retention_rate: "Retenção %",
  approval_rate: "Aprovação %",
  conv_rate: "Conversão %",
  ticket: "Ticket (R$)",
  cps_media: "CPS Mídia (R$)",
  spend_media: "Invest. Mídia (R$)",
  spend_grupos: "Invest. Grupos (R$)",
  spend_impulso: "Invest. Impulso (R$)",
  sessions_organic: "Sessões Orgânicas",
};

const DRIVER_KEYS = Object.keys(DRIVER_LABELS) as (keyof ExtractedMonth)[];

type Step = "upload" | "loading" | "validate";

export function PlanningImageImport({
  open,
  onOpenChange,
  onConfirm,
  existingDrivers,
}: PlanningImageImportProps) {
  const [step, setStep] = useState<Step>("upload");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<ExtractedMonth[]>([]);
  const [notes, setNotes] = useState("");
  const [editedData, setEditedData] = useState<ExtractedMonth[]>([]);

  const reset = useCallback(() => {
    setStep("upload");
    setImagePreview(null);
    setExtractedData([]);
    setEditedData([]);
    setNotes("");
  }, []);

  const handleClose = () => {
    reset();
    onOpenChange(false);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Selecione um arquivo de imagem (PNG, JPG, etc.)");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.error("Imagem muito grande. Máximo: 10MB");
      return;
    }

    // Preview
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target?.result as string;
      setImagePreview(dataUrl);
      setStep("loading");

      try {
        // Extract base64 without prefix
        const base64 = dataUrl.split(",")[1];
        const mimeType = file.type;

        const { data, error } = await supabase.functions.invoke(
          "extract-planning-from-image",
          {
            body: { image_base64: base64, image_mime_type: mimeType },
          }
        );

        if (error) throw error;

        if (data?.error) {
          toast.error(data.error);
          setStep("upload");
          return;
        }

        const months: ExtractedMonth[] = data.months || [];
        // Ensure all 12 months exist
        const fullMonths: ExtractedMonth[] = Array.from({ length: 12 }, (_, i) => {
          const found = months.find((m: ExtractedMonth) => m.month === i + 1);
          return found || { month: i + 1, retention_rate: null, approval_rate: null, conv_rate: null, ticket: null, cps_media: null, spend_media: null, spend_grupos: null, spend_impulso: null, sessions_organic: null };
        });

        setExtractedData(fullMonths);
        setEditedData(JSON.parse(JSON.stringify(fullMonths)));
        setNotes(data.notes || "");
        setStep("validate");
      } catch (err: any) {
        console.error("Extraction error:", err);
        toast.error("Erro ao extrair dados: " + (err.message || "erro desconhecido"));
        setStep("upload");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCellChange = (monthIdx: number, field: keyof ExtractedMonth, value: string) => {
    setEditedData((prev) => {
      const next = [...prev];
      const numVal = value === "" ? null : parseFloat(value);
      next[monthIdx] = { ...next[monthIdx], [field]: isNaN(numVal as number) ? null : numVal };
      return next;
    });
  };

  const handleConfirm = () => {
    const drivers: Partial<MonthDriver>[] = editedData
      .filter((m) => DRIVER_KEYS.some((k) => m[k] !== null))
      .map((m) => ({
        month: m.month,
        retention_rate: m.retention_rate,
        approval_rate: m.approval_rate,
        conv_rate: m.conv_rate,
        ticket: m.ticket,
        cps_media: m.cps_media,
        spend_media: m.spend_media,
        spend_grupos: m.spend_grupos,
        spend_impulso: m.spend_impulso,
        sessions_organic: m.sessions_organic,
      }));

    if (drivers.length === 0) {
      toast.error("Nenhum dado para importar");
      return;
    }

    onConfirm(drivers);
    handleClose();
    toast.success(`${drivers.length} meses importados com sucesso!`);
  };

  const hasChanges = (monthIdx: number, field: keyof ExtractedMonth): boolean => {
    const original = extractedData[monthIdx]?.[field];
    const edited = editedData[monthIdx]?.[field];
    return original !== edited;
  };

  const hasExistingValue = (month: number, field: string): boolean => {
    const existing = existingDrivers?.find((d) => d.month === month);
    if (!existing) return false;
    return existing[field as keyof MonthDriver] != null;
  };

  const filledCount = editedData.filter((m) =>
    DRIVER_KEYS.some((k) => m[k] !== null)
  ).length;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-5xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ImageIcon className="h-5 w-5 text-primary" />
            Importar Planejamento via Imagem
          </DialogTitle>
          <DialogDescription>
            {step === "upload" && "Envie uma imagem (screenshot) da sua planilha de planejamento. A IA identificará os drivers automaticamente."}
            {step === "loading" && "Analisando imagem com IA..."}
            {step === "validate" && "Revise e ajuste os valores extraídos antes de confirmar a importação."}
          </DialogDescription>
        </DialogHeader>

        {/* UPLOAD STEP */}
        {step === "upload" && (
          <div className="space-y-4">
            <div className="border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary/50 transition-colors">
              <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-sm text-muted-foreground mb-3">
                Arraste ou clique para selecionar a imagem
              </p>
              <Label htmlFor="planning-image-input">
                <Button variant="outline" asChild>
                  <span>Selecionar Imagem</span>
                </Button>
              </Label>
              <Input
                id="planning-image-input"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileSelect}
              />
            </div>
            <div className="bg-muted/50 rounded-lg p-3 text-xs text-muted-foreground space-y-1">
              <p className="font-medium">💡 Dicas para melhor extração:</p>
              <ul className="list-disc list-inside space-y-0.5">
                <li>Use screenshots nítidos de planilhas (Google Sheets, Excel, etc.)</li>
                <li>Certifique-se que os meses e valores estão visíveis</li>
                <li>A IA reconhece drivers como: conversão, ticket, CPS, retenção, investimento, sessões orgânicas</li>
              </ul>
            </div>
          </div>
        )}

        {/* LOADING STEP */}
        {step === "loading" && (
          <div className="flex flex-col items-center justify-center py-12 space-y-4">
            {imagePreview && (
              <img
                src={imagePreview}
                alt="Preview"
                className="max-h-40 rounded-lg border border-border object-contain opacity-60"
              />
            )}
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">
              Extraindo dados da imagem com IA...
            </p>
          </div>
        )}

        {/* VALIDATE STEP */}
        {step === "validate" && (
          <div className="space-y-3">
            {notes && (
              <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 text-sm">
                <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                <p className="text-foreground/80">{notes}</p>
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="outline" className="text-xs">{filledCount} meses com dados</Badge>
              <span>•</span>
              <span>Valores editáveis — ajuste antes de confirmar</span>
            </div>

            <ScrollArea className="max-h-[45vh]">
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left p-2 font-medium text-muted-foreground sticky left-0 bg-background z-10 min-w-[100px]">
                        Driver
                      </th>
                      {MONTH_NAMES.map((name, i) => (
                        <th
                          key={i}
                          className="text-center p-1.5 font-medium text-muted-foreground min-w-[70px]"
                        >
                          {name.slice(0, 3)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {DRIVER_KEYS.map((field) => (
                      <tr key={field} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="p-2 font-medium text-foreground/80 sticky left-0 bg-background z-10 text-xs whitespace-nowrap">
                          {DRIVER_LABELS[field]}
                        </td>
                        {editedData.map((m, i) => {
                          const val = m[field];
                          const changed = hasChanges(i, field);
                          const willOverwrite = hasExistingValue(m.month, field) && val !== null;

                          return (
                            <td key={i} className="p-0.5">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Input
                                    type="number"
                                    value={val ?? ""}
                                    onChange={(e) => handleCellChange(i, field, e.target.value)}
                                    className={`h-7 text-xs text-center px-1 ${
                                      changed
                                        ? "border-blue-400 bg-blue-50/50 dark:bg-blue-950/30"
                                        : val !== null
                                        ? "border-emerald-400/50 bg-emerald-50/30 dark:bg-emerald-950/20"
                                        : "border-border/30 bg-muted/20"
                                    } ${willOverwrite ? "ring-1 ring-amber-400/50" : ""}`}
                                    placeholder="—"
                                  />
                                </TooltipTrigger>
                                {willOverwrite && (
                                  <TooltipContent side="top" className="text-xs">
                                    Vai sobrescrever valor existente
                                  </TooltipContent>
                                )}
                              </Tooltip>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ScrollArea>

            {imagePreview && (
              <details className="text-xs">
                <summary className="text-muted-foreground cursor-pointer hover:text-foreground transition-colors">
                  Ver imagem original
                </summary>
                <img
                  src={imagePreview}
                  alt="Imagem original"
                  className="mt-2 max-h-48 rounded-lg border border-border object-contain"
                />
              </details>
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          {step === "validate" && (
            <>
              <Button variant="outline" onClick={reset}>
                <X className="h-4 w-4 mr-1" />
                Tentar outra imagem
              </Button>
              <Button onClick={handleConfirm}>
                <Check className="h-4 w-4 mr-1" />
                Confirmar Importação ({filledCount} meses)
              </Button>
            </>
          )}
          {step === "upload" && (
            <Button variant="outline" onClick={handleClose}>
              Cancelar
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
