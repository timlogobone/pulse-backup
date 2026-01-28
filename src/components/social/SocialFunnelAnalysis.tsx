import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Target, AlertTriangle, HelpCircle, ArrowRight } from "lucide-react";
import { FunnelRates, Bottleneck } from "@/hooks/useSocialInstagram";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface SocialFunnelAnalysisProps {
  hasData: boolean;
  funnelRates: FunnelRates;
  bottleneck: Bottleneck;
  boostSpend?: number;
  newFollowers?: number;
}

interface FunnelStepRowProps {
  label: string;
  value: number;
  tooltip?: string;
  conversionLabel?: string;
  conversionValue?: string;
  isBottleneck?: boolean;
  showBar?: boolean;
  barColor?: string;
}

function FunnelStepRow({ 
  label, 
  value, 
  tooltip, 
  conversionLabel, 
  conversionValue,
  isBottleneck,
  showBar = true,
  barColor = "bg-primary"
}: FunnelStepRowProps) {
  const barWidth = Math.min(Math.max(value * 10, 5), 100);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-foreground/70">{label}</span>
          {tooltip && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <HelpCircle className="h-3 w-3 text-foreground/30 cursor-help" />
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-[250px] bg-popover border-border">
                  <p className="text-[10px]">{tooltip}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
        <div className="flex items-center gap-2">
          {conversionLabel && (
            <span className="text-[10px] text-foreground/50">{conversionLabel}</span>
          )}
          <Badge 
            variant="outline" 
            className={`text-[10px] px-1.5 py-0 h-5 font-medium tabular-nums ${
              isBottleneck 
                ? "bg-rose-500/10 text-rose-400 border-rose-500/30" 
                : "bg-rose-500/10 text-rose-400 border-rose-500/30"
            }`}
          >
            {conversionValue || `${value.toFixed(2)}%`}
          </Badge>
        </div>
      </div>
      {showBar && (
        <div className="h-1.5 bg-muted/50 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${isBottleneck ? "bg-rose-400" : barColor}`}
            style={{ width: `${barWidth}%` }}
          />
        </div>
      )}
    </div>
  );
}

function FunnelStage({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2 py-2 border-b border-border/30">
      <div className="flex-1">
        <span className="text-xs text-foreground/60">{label}</span>
      </div>
      <span className="text-lg font-semibold tabular-nums text-foreground">{value}</span>
    </div>
  );
}

export function SocialFunnelAnalysis({ 
  hasData, 
  funnelRates, 
  bottleneck,
  boostSpend = 0,
  newFollowers = 0
}: SocialFunnelAnalysisProps) {
  const [compareMode, setCompareMode] = React.useState(false);
  const costPerFollower = newFollowers > 0 && boostSpend > 0 ? boostSpend / newFollowers : null;

  if (!hasData) {
    return (
      <Card className="glass-card h-full">
        <CardHeader className="pb-2 pt-4 px-5">
          <CardTitle className="text-base font-medium flex items-center gap-2 text-foreground/90">
            <Target className="h-4 w-4 text-primary" />
            Leitura do Funil
          </CardTitle>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Target className="h-10 w-10 text-foreground/15 mb-3" />
            <p className="text-sm text-foreground/40">
              Preencha números do mês para atualizar funil (minutos)
            </p>
            <p className="text-xs text-foreground/30 mt-1">
              Leitura estratégica orientada à decisão (não é relatório)
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card h-full">
      <CardHeader className="pb-2 pt-4 px-5">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-medium flex items-center gap-2 text-foreground/90">
            <Target className="h-4 w-4 text-primary" />
            Leitura do Funil
          </CardTitle>
          <div className="flex items-center gap-2">
            <Label htmlFor="compare-mode" className="text-[10px] text-foreground/50">
              Comparar mês anterior
            </Label>
            <Switch 
              id="compare-mode" 
              checked={compareMode} 
              onCheckedChange={setCompareMode}
              className="scale-75"
            />
          </div>
        </div>
        <p className="text-xs text-foreground/50 mt-1">
          Leitura estratégica orientada à decisão (não é relatório)
        </p>
      </CardHeader>
      
      <CardContent className="px-5 pb-5 space-y-4">
        {/* Funnel Conversion Rates */}
        <div className="space-y-3">
          <FunnelStepRow
            label="Alcance → Perfil"
            value={funnelRates.reachToProfile}
            tooltip="% de pessoas alcançadas que visitaram o perfil"
            conversionLabel="Alcance → Perfil"
            isBottleneck={bottleneck.step === "Alcance → Perfil"}
            barColor="bg-orange-400"
          />
          <FunnelStepRow
            label="Perfil → Link"
            value={funnelRates.profileToLink}
            tooltip="% de visitantes do perfil que clicaram no link"
            conversionLabel="Perfil → Link"
            isBottleneck={bottleneck.step === "Perfil → Link"}
            barColor="bg-yellow-400"
          />
          <FunnelStepRow
            label="Alcance → Seguidores (principal)"
            value={funnelRates.reachToFollowers}
            tooltip="% de pessoas alcançadas que viraram seguidores"
            conversionLabel="Alcance → Seguidores"
            isBottleneck={bottleneck.step === "Alcance → Seguidores"}
            barColor="bg-emerald-400"
          />
        </div>

        {/* Additional metrics section */}
        <div className="space-y-3 pt-3 border-t border-border/30">
          <div className="space-y-2">
            <div className="flex items-start gap-2">
              <span className="text-xs font-medium text-foreground/70">Interesse ao entrar no perfil</span>
            </div>
            <p className="text-[10px] text-foreground/40 leading-relaxed">
              Relação entre Visitas ao Perfil e Novos Seguidores é a métrica.
            </p>
            <div className="flex items-center justify-between">
              <span className="text-xs text-foreground/60">Perfil → Seguidores</span>
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 bg-rose-500/10 text-rose-400 border-rose-500/30">
                {funnelRates.profileToFollowers.toFixed(2)}%
              </Badge>
            </div>
          </div>
        </div>

        {/* Taxa de Churn */}
        <div className="space-y-2 pt-3 border-t border-border/30">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-foreground/70">Taxa de churn</span>
              <p className="text-[10px] text-foreground/40">
                Percentual de seguidores perdidos em relação aos novos seguidores do mês.
              </p>
            </div>
            <span className={`text-sm font-semibold tabular-nums ${
              funnelRates.churnRate > 50 ? "text-red-400" : 
              funnelRates.churnRate > 25 ? "text-amber-400" : "text-emerald-400"
            }`}>
              {funnelRates.churnRate.toFixed(1)}%
            </span>
          </div>
          <p className="text-[10px] text-foreground/40 font-mono">
            Seguidores perdidos ÷ Novos seguidores no período × 100
          </p>
        </div>

        {/* Custo por Seguidor */}
        <div className="space-y-2 pt-3 border-t border-border/30">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-foreground/70">Custo por Seguidor</span>
              <p className="text-[10px] text-foreground/40">
                Valor investido em impulsionamento dividido pelos novos seguidores.
              </p>
            </div>
            <span className="text-sm font-semibold tabular-nums text-foreground">
              {costPerFollower !== null ? `R$ ${costPerFollower.toFixed(2)}` : "—"}
            </span>
          </div>
          <p className="text-[10px] text-foreground/40 font-mono">
            Impulsionamento (R$ {boostSpend.toFixed(2)}) ÷ Novos seguidores ({newFollowers})
          </p>
        </div>

        {/* Bottleneck Alert */}
        <div className="p-3 rounded-lg bg-rose-500/5 border border-rose-500/20">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-400 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-xs font-medium text-rose-400">Gargalo do mês</p>
              <p className="text-xs text-foreground/60 mt-0.5 flex items-center gap-1.5">
                Maior perda no funil: 
                <span className="font-medium text-foreground/80">{bottleneck.step}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Leitura do mês */}
        <div className="space-y-2 pt-3 border-t border-border/30">
          <span className="text-xs font-medium text-foreground/70">Leitura do mês</span>
          <p className="text-xs text-foreground/60 leading-relaxed">
            Leitura do mês: sem dados preenchidos. Preencha o check-in para destravar a leitura do funil.
            <span className="font-medium text-foreground/80"> Foco do próximo mês:</span> preencher os números do Instagram Insights.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
