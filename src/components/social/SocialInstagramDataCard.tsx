import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Instagram, RefreshCw, HelpCircle, Link2, CloudOff, CheckCircle2 } from "lucide-react";
import { SocialInstagramData, FunnelRates } from "@/hooks/useSocialInstagram";
import { Badge } from "@/components/ui/badge";
import { VariationBadge } from "@/components/shared/VariationBadge";
import { useSocialInstagramSync } from "@/hooks/useSocialInstagramSync";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

interface SocialInstagramDataCardProps {
  month: number;
  year: number;
  data: Partial<SocialInstagramData>;
  previousMonthData?: SocialInstagramData;
  funnelRates?: FunnelRates;
  onBoostSpendChange?: (value: number) => void;
}

const MONTHS = [
  "", "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

function formatNumber(value: number): string {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return value.toLocaleString("pt-BR");
}

interface MetricRowProps {
  label: string;
  value: number;
  previousValue?: number;
  tooltip: string;
  percentBadge?: string;
}

function MetricRow({ label, value, previousValue, tooltip, percentBadge }: MetricRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <span className="text-sm text-foreground/80">{label}</span>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <HelpCircle className="h-3.5 w-3.5 text-foreground/40 cursor-help flex-shrink-0" />
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-[280px] bg-popover border-border">
              <p className="text-xs">{tooltip}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      <div className="flex items-center gap-2">
        {previousValue !== undefined && previousValue > 0 && (
          <VariationBadge current={value} previous={previousValue} className="text-[10px]" />
        )}
        {percentBadge && (
          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 bg-muted/50 text-foreground/60 border-border/50">
            {percentBadge}
          </Badge>
        )}
        <span className="w-24 text-right text-sm font-semibold tabular-nums">
          {formatNumber(value)}
        </span>
      </div>
    </div>
  );
}

export function SocialInstagramDataCard({ 
  month, 
  year, 
  data, 
  previousMonthData, 
  funnelRates,
  onBoostSpendChange,
}: SocialInstagramDataCardProps) {
  const monthName = MONTHS[month] || `Mês ${month}`;
  const hasData = (data.reach || 0) > 0;
  const hasPreviousData = previousMonthData && (previousMonthData.reach || 0) > 0;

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
    <Card className="glass-card h-full">
      <CardHeader className="pb-2 pt-4 px-5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-base font-medium flex items-center gap-2 text-foreground/90">
            <Instagram className="h-4 w-4 text-pink-500" />
            Dados do Instagram — {monthName} {year}
          </CardTitle>
          <div className="flex items-center gap-2">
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
        </div>
        <div className="flex items-center justify-between mt-1">
          <p className="text-xs text-foreground/50">
            {isConnected 
              ? hasPreviousData 
                ? `Comparando com ${MONTHS[previousMonthData?.month || 0]} (mês anterior)`
                : "Dados sincronizados automaticamente via API"
              : "Conecte sua conta do Instagram para sincronizar dados"
            }
          </p>
          {lastSyncAt && (
            <span className="text-[10px] text-foreground/40">
              Última sync: {lastSyncAt}
            </span>
          )}
        </div>
      </CardHeader>
      
      <CardContent className="px-5 pb-5 space-y-4">
        {!isConnected && !isCheckingIntegration && (
          <div className="p-4 rounded-lg bg-amber-500/5 border border-amber-500/20 flex items-start gap-3">
            <Link2 className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-amber-500">Instagram não conectado</p>
              <p className="text-xs text-foreground/60 mt-1">
                Conecte sua conta Meta Ads com Instagram Business para sincronizar dados automaticamente.
                Vá em <span className="font-medium">Integrações</span> e configure o Meta Ads com seu Instagram Business.
              </p>
            </div>
          </div>
        )}

        {/* Alcance Section */}
        <div className="space-y-1">
          <div className="flex items-center gap-2 pb-1 border-b border-border/50">
            <div className="w-1 h-4 bg-red-500 rounded-full" />
            <h4 className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">Alcance</h4>
          </div>
          <MetricRow
            label="Contas alcançadas"
            value={data.reach || 0}
            previousValue={previousMonthData?.reach}
            tooltip="Total de contas únicas que viram seu conteúdo no período"
          />
        </div>

        {/* Interesse Section */}
        <div className="space-y-1">
          <div className="flex items-center gap-2 pb-1 border-b border-border/50">
            <div className="w-1 h-4 bg-orange-500 rounded-full" />
            <h4 className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">Interesse</h4>
          </div>
          <MetricRow
            label="Visitas ao perfil"
            value={data.profile_visits || 0}
            previousValue={previousMonthData?.profile_visits}
            tooltip="Número de vezes que seu perfil foi visitado"
            percentBadge={funnelRates ? `${funnelRates.reachToProfile.toFixed(1)}%` : undefined}
          />
          <MetricRow
            label="Cliques no link da bio"
            value={data.link_clicks || 0}
            previousValue={previousMonthData?.link_clicks}
            tooltip="Número de cliques no link da sua bio"
            percentBadge={funnelRates ? `${funnelRates.profileToLink.toFixed(1)}%` : undefined}
          />
        </div>

        {/* Crescimento Section */}
        <div className="space-y-1">
          <div className="flex items-center gap-2 pb-1 border-b border-border/50">
            <div className="w-1 h-4 bg-emerald-500 rounded-full" />
            <h4 className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">Crescimento</h4>
          </div>
          <MetricRow
            label="Novos seguidores no período"
            value={data.new_followers || 0}
            previousValue={previousMonthData?.new_followers}
            tooltip="Quantidade de novas contas que começaram a seguir você"
            percentBadge={funnelRates ? `${funnelRates.reachToFollowers.toFixed(2)}%` : undefined}
          />
          <MetricRow
            label="Seguidores perdidos"
            value={data.lost_followers || 0}
            previousValue={previousMonthData?.lost_followers}
            tooltip="Quantidade de contas que deixaram de seguir você"
            percentBadge={funnelRates ? `${funnelRates.churnRate.toFixed(1)}%` : undefined}
          />
        </div>

        {/* Investment Section */}
        <div className="space-y-1 pt-2 border-t border-border/30">
          <div className="flex items-center gap-2 pb-1">
            <div className="w-1 h-4 bg-purple-500/50 rounded-full" />
            <h4 className="text-xs font-medium text-foreground/50 uppercase tracking-wide">
              Investimento
            </h4>
            <span className="text-[10px] text-foreground/30">(manual)</span>
          </div>
          <div className="flex items-center justify-between gap-4 py-2">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <span className="text-sm text-foreground/80">Gasto em impulsionamento</span>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <HelpCircle className="h-3.5 w-3.5 text-foreground/40 cursor-help flex-shrink-0" />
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
                value={data.boost_spend || 0}
                onChange={(e) => onBoostSpendChange?.(parseFloat(e.target.value) || 0)}
                className="w-24 h-8 text-right text-sm font-semibold tabular-nums bg-muted/30 border-border/50"
                min={0}
                step={0.01}
              />
            </div>
          </div>
        </div>

        {/* No data state */}
        {!hasData && isConnected && (
          <div className="text-center py-4">
            <p className="text-xs text-foreground/50">
              Nenhum dado disponível para este mês. 
              <button onClick={handleSync} className="text-primary ml-1 hover:underline">
                Sincronizar agora
              </button>
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
