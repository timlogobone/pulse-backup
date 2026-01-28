import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { TrendingUp, AlertTriangle, Info, ArrowDown } from "lucide-react";
import { FunnelRates, Bottleneck } from "@/hooks/useSocialInstagram";

interface SocialFunnelAnalysisProps {
  hasData: boolean;
  funnelRates: FunnelRates;
  bottleneck: Bottleneck;
}

interface FunnelStepProps {
  label: string;
  value: number;
  tooltip: string;
  isBottleneck?: boolean;
}

function FunnelStep({ label, value, tooltip, isBottleneck }: FunnelStepProps) {
  // Calculate bar width based on value (normalize to max 100%)
  const barWidth = Math.min(value * 5, 100); // Scale for visibility

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm text-foreground/80">{label}</span>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-3.5 w-3.5 text-foreground/40 cursor-help" />
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-[250px]">
                <p className="text-xs">{tooltip}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <span className={`text-sm font-medium tabular-nums ${isBottleneck ? "text-amber-500" : "text-foreground"}`}>
          {value.toFixed(2)}%
        </span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            isBottleneck ? "bg-amber-500" : "bg-primary"
          }`}
          style={{ width: `${barWidth}%` }}
        />
      </div>
    </div>
  );
}

function FunnelStage({ label, isLast }: { label: string; isLast?: boolean }) {
  return (
    <div className="flex flex-col items-center">
      <div className="px-4 py-2 bg-primary/10 rounded-lg border border-primary/20 text-sm font-medium text-foreground">
        {label}
      </div>
      {!isLast && (
        <ArrowDown className="h-5 w-5 text-foreground/30 my-1" />
      )}
    </div>
  );
}

export function SocialFunnelAnalysis({ hasData, funnelRates, bottleneck }: SocialFunnelAnalysisProps) {
  if (!hasData) {
    return (
      <Card className="glass-card h-full">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            Leitura do Funil
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <TrendingUp className="h-12 w-12 text-foreground/20 mb-4" />
            <p className="text-foreground/50 text-sm">
              Preencha os dados do mês para visualizar o funil
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-primary" />
          Leitura do Funil
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Visual Funnel */}
        <div className="flex flex-col items-center gap-0 py-4">
          <FunnelStage label="Alcance" />
          <FunnelStage label="Visitas ao Perfil" />
          <FunnelStage label="Cliques no Link" />
          <FunnelStage label="Novos Seguidores" isLast />
        </div>

        {/* Conversion Rates */}
        <div className="space-y-4">
          <FunnelStep
            label="Alcance → Perfil"
            value={funnelRates.reachToProfile}
            tooltip="% de pessoas alcançadas que visitaram o perfil"
            isBottleneck={bottleneck.step === "Alcance → Perfil"}
          />
          <FunnelStep
            label="Perfil → Link"
            value={funnelRates.profileToLink}
            tooltip="% de visitantes do perfil que clicaram no link"
            isBottleneck={bottleneck.step === "Perfil → Link"}
          />
          <FunnelStep
            label="Alcance → Seguidores"
            value={funnelRates.reachToFollowers}
            tooltip="% de pessoas alcançadas que viraram seguidores"
            isBottleneck={bottleneck.step === "Alcance → Seguidores"}
          />
          <FunnelStep
            label="Perfil → Seguidores"
            value={funnelRates.profileToFollowers}
            tooltip="% de visitantes do perfil que viraram seguidores"
          />
        </div>

        {/* Additional Metrics */}
        <div className="space-y-3 pt-4 border-t border-border/50">
          <div className="flex items-center justify-between">
            <span className="text-sm text-foreground/70">Taxa de Churn</span>
            <span className={`text-sm font-medium tabular-nums ${
              funnelRates.churnRate > 30 ? "text-red-500" : 
              funnelRates.churnRate > 15 ? "text-amber-500" : "text-green-500"
            }`}>
              {funnelRates.churnRate.toFixed(1)}%
            </span>
          </div>
          {funnelRates.costPerFollower !== null && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-foreground/70">Custo por Seguidor</span>
              <span className="text-sm font-medium tabular-nums">
                R$ {funnelRates.costPerFollower.toFixed(2)}
              </span>
            </div>
          )}
        </div>

        {/* Bottleneck Alert */}
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-amber-500">Gargalo do mês</p>
              <p className="text-sm text-foreground/70 mt-0.5">
                {bottleneck.step} ({bottleneck.rate.toFixed(2)}%)
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
