import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Instagram, RefreshCw, CloudOff, CheckCircle2, HelpCircle } from "lucide-react";
import { useSocialInstagramSync } from "@/hooks/useSocialInstagramSync";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

interface SocialConnectionCardProps {
  month: number;
  year: number;
  boostSpend?: number;
  onBoostSpendChange?: (value: number) => void;
}

export function SocialConnectionCard({
  month,
  year,
  boostSpend = 0,
  onBoostSpendChange,
}: SocialConnectionCardProps) {
  const { 
    integrationStatus, 
    isCheckingIntegration, 
    syncMonth, 
    isSyncing 
  } = useSocialInstagramSync();

  const handleSync = () => {
    syncMonth({ month, year });
  };

  const isConnected = integrationStatus?.isConnected && integrationStatus?.hasInstagramId;
  const lastSyncAt = integrationStatus?.lastSyncAt 
    ? formatDistanceToNow(new Date(integrationStatus.lastSyncAt), { addSuffix: true, locale: ptBR })
    : null;

  return (
    <Card className="glass-card">
      <CardContent className="p-4">
        {/* Status row */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Instagram className="h-4 w-4 text-pink-500" />
            <span className="text-sm font-medium text-foreground/90">Instagram</span>
            {isConnected ? (
              <Badge 
                variant="outline" 
                className="text-[10px] px-2 py-0.5 bg-emerald-500/10 text-emerald-500 border-emerald-500/30 flex items-center gap-1"
              >
                <CheckCircle2 className="h-3 w-3" />
                Conectado
              </Badge>
            ) : (
              <Badge 
                variant="outline" 
                className="text-[10px] px-2 py-0.5 bg-amber-500/10 text-amber-500 border-amber-500/30 flex items-center gap-1"
              >
                <CloudOff className="h-3 w-3" />
                Não conectado
              </Badge>
            )}
            {lastSyncAt && (
              <span className="text-[10px] text-foreground/40 hidden sm:inline">
                • Última sync: {lastSyncAt}
              </span>
            )}
          </div>
          {isConnected && (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleSync}
              disabled={isSyncing || isCheckingIntegration}
              className="h-7 text-xs gap-1"
            >
              <RefreshCw className={`h-3 w-3 ${isSyncing ? "animate-spin" : ""}`} />
              {isSyncing ? "Sincronizando..." : "Atualizar"}
            </Button>
          )}
        </div>
        
        {/* Investment row */}
        <div className="flex items-center justify-between pt-3 border-t border-border/50">
          <div className="flex items-center gap-2">
            <span className="text-sm text-foreground/70">Impulsionamento do mês</span>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <HelpCircle className="h-3.5 w-3.5 text-foreground/40 cursor-help" />
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-[280px] bg-popover border-border">
                  <p className="text-xs">Valor total investido em impulsionamento de posts no mês (R$)</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-foreground/60">R$</span>
            <Input
              type="number"
              value={boostSpend}
              onChange={(e) => onBoostSpendChange?.(parseFloat(e.target.value) || 0)}
              className="w-24 h-8 text-right text-sm font-semibold tabular-nums bg-muted/30 border-border/50"
              min={0}
              step={0.01}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
