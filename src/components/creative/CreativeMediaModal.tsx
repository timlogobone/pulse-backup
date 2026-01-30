import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Image as ImageIcon, Layers, Play } from "lucide-react";
import { Creative } from "@/hooks/useCreativeRadar";
import { cn } from "@/lib/utils";
import { CreativeMediaContent } from "@/components/creative/CreativeMediaContent";
import { useApp } from "@/contexts/AppContext";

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

interface MetricItemProps {
  label: string;
  value: string | number;
  highlight?: "positive" | "negative" | null;
}

function MetricItem({ label, value, highlight }: MetricItemProps) {
  return (
    <div className="space-y-1">
      <span className="text-muted-foreground text-xs">{label}</span>
      <p
        className={cn(
          "font-semibold tabular-nums text-lg",
          highlight === "positive" && "text-green-500",
          highlight === "negative" && "text-red-500"
        )}
      >
        {value}
      </p>
    </div>
  );
}

export function CreativeMediaModal({ isOpen, onClose, creative }: CreativeMediaModalProps) {
  const { currentAccount } = useApp();

  if (!creative) return null;

  const FormatIcon = formatIcons[creative.format as keyof typeof formatIcons] || ImageIcon;

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);

  const formatNumber = (value: number) => value.toLocaleString("pt-BR");

  const roasHighlight = creative.roas >= 3 ? "positive" : creative.roas < 1.5 ? "negative" : null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl p-0 h-[85vh] max-h-[85vh] flex flex-col overflow-hidden">
        <DialogHeader className="p-4 border-b border-border">
          <DialogTitle className="flex items-center gap-2 text-sm font-medium pr-8">
            <FormatIcon className="h-4 w-4 text-muted-foreground" />
            <span className="truncate flex-1">{creative.ad_name}</span>
            <Badge variant="outline" className="text-xs shrink-0">
              {creative.format || "image"}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col md:flex-row flex-1 min-h-0 overflow-hidden">
          {/* Left Column - Preview */}
          <div className="md:w-3/5 flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 overflow-auto flex items-center justify-center bg-black">
              <CreativeMediaContent
                creative={creative}
                accountId={currentAccount?.id}
                isOpen={isOpen}
                fallbackIcon={FormatIcon}
                fillContainer
              />
            </div>
          </div>

          {/* Right Column - Metrics */}
          <ScrollArea className="md:w-2/5 min-h-0 overflow-auto border-t md:border-t-0 md:border-l border-border">
            <div className="p-6 space-y-6">
              {/* Ad hierarchy */}
              <div className="space-y-4">
                <div className="space-y-1">
                  <span className="text-muted-foreground text-xs">Conjunto de Anúncio</span>
                  <p className="font-medium text-sm" title={creative.adset_name}>
                    {creative.adset_name || "—"}
                  </p>
                </div>
                <div className="space-y-1">
                  <span className="text-muted-foreground text-xs">Campanha</span>
                  <p className="font-medium text-sm" title={creative.campaign_name}>
                    {creative.campaign_name || "—"}
                  </p>
                </div>
              </div>

              <Separator />

              {/* Metrics grid 2x4 */}
              <div className="grid grid-cols-2 gap-x-6 gap-y-4">
                <MetricItem label="Investimento" value={formatCurrency(creative.spend)} />
                <MetricItem label="Compras" value={creative.purchases} />
                <MetricItem label="ROAS" value={`${creative.roas.toFixed(2)}x`} highlight={roasHighlight} />
                <MetricItem label="CTR Link" value={`${creative.ctr_link.toFixed(2)}%`} />
                <MetricItem label="Receita" value={formatCurrency(creative.revenue)} />
                <MetricItem label="Impressões" value={formatNumber(creative.impressions)} />
                <MetricItem label="Cliques no Link" value={formatNumber(creative.link_clicks)} />
                <MetricItem label="TSR" value={`${creative.tsr.toFixed(1)}%`} />
              </div>
            </div>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  );
}
