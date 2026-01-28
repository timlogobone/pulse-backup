import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Target, AlertTriangle, HelpCircle, TrendingDown, DollarSign, Users, Eye, Link, UserPlus } from "lucide-react";
import { FunnelRates, Bottleneck } from "@/hooks/useSocialInstagram";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface SocialFunnelAnalysisProps {
  hasData: boolean;
  funnelRates: FunnelRates;
  bottleneck: Bottleneck;
  boostSpend?: number;
  newFollowers?: number;
  reach?: number;
  profileVisits?: number;
  linkClicks?: number;
  lostFollowers?: number;
}

// Thresholds based on user specifications
const FUNNEL_THRESHOLDS = {
  reachToProfile: { critical: 10, warning: 25 },
  profileToLink: { critical: 10, warning: 25 },
  reachToFollowers: { critical: 10, warning: 25 },
  profileToFollowers: { critical: 10, warning: 25 },
  churnRate: { good: 5, warning: 10 }, // Inverse: lower is better
};

const FUNNEL_TOOLTIPS = {
  reachToProfile: "De cada 100 contas alcançadas, quantas entram no seu perfil. Se estiver baixo, falta curiosidade/CTA no conteúdo para levar ao perfil.",
  profileToLink: "De cada 100 visitas ao perfil, quantas viram clique no link. Mede clareza da bio, promessa do link e força do CTA (ex.: 'baixe', 'compre', 'fale comigo').",
  reachToFollowers: "De cada 100 contas alcançadas, quantas viraram seguidoras. É sua métrica de crescimento: conteúdo certo + CTA de seguir + consistência.",
  profileToFollowers: "Percentual de visitantes do perfil que viraram seguidores. Mede o quão convincente é a página do perfil (bio, destaques, posts fixados, prova social).",
  churnRate: "Percentual de seguidores perdidos em relação aos novos seguidores do mês. Seguidores perdidos ÷ Novos seguidores no período × 100.",
};

function getStatusColor(value: number, thresholds: { critical: number; warning: number }, inverse = false): "critical" | "warning" | "good" {
  if (inverse) {
    // For churn: lower is better
    if (value <= thresholds.critical) return "good"; // 0-5% good
    if (value <= thresholds.warning) return "warning"; // 6-10% warning
    return "critical"; // >10% critical
  }
  // Standard: higher is better
  if (value < thresholds.critical) return "critical"; // 0-10% critical
  if (value < thresholds.warning) return "warning"; // 10-25% warning
  return "good"; // >25% good
}

function getChurnStatus(value: number): "critical" | "warning" | "good" {
  if (value <= 5) return "good";
  if (value <= 10) return "warning";
  return "critical";
}

const statusStyles = {
  critical: {
    badge: "bg-red-500/15 text-red-400 border-red-500/30",
    bar: "bg-red-400",
    text: "text-red-400",
  },
  warning: {
    badge: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    bar: "bg-amber-400",
    text: "text-amber-400",
  },
  good: {
    badge: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    bar: "bg-emerald-400",
    text: "text-emerald-400",
  },
};

interface FunnelCardProps {
  icon: React.ReactNode;
  label: string;
  value: number;
  conversionLabel: string;
  conversionValue: number;
  tooltip: string;
  status: "critical" | "warning" | "good";
  isBottleneck?: boolean;
}

function FunnelCard({ icon, label, value, conversionLabel, conversionValue, tooltip, status, isBottleneck }: FunnelCardProps) {
  const styles = statusStyles[status];
  
  return (
    <div className={cn(
      "p-3 rounded-lg bg-card/50 border transition-all",
      isBottleneck ? "border-rose-500/40 bg-rose-500/5" : "border-border/50"
    )}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className={cn("p-1.5 rounded-md", isBottleneck ? "bg-rose-500/10" : "bg-muted/50")}>
            {icon}
          </div>
          <div className="min-w-0">
            <span className="text-xs font-medium text-foreground/80 block">{label}</span>
            <span className="text-lg font-bold tabular-nums text-foreground">{value.toLocaleString("pt-BR")}</span>
          </div>
        </div>
        
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <div className="text-right">
            <span className="text-[10px] text-foreground/50 block">{conversionLabel}</span>
            <Badge variant="outline" className={cn("text-xs px-1.5 py-0 h-5 font-semibold tabular-nums", styles.badge)}>
              {conversionValue.toFixed(1)}%
            </Badge>
          </div>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <HelpCircle className="h-3.5 w-3.5 text-foreground/30 cursor-help flex-shrink-0" />
              </TooltipTrigger>
              <TooltipContent side="left" className="max-w-[280px] bg-popover border-border">
                <p className="text-xs leading-relaxed">{tooltip}</p>
                <div className="mt-2 pt-2 border-t border-border/50 text-[10px] text-foreground/60">
                  <span className="text-red-400">0-10% crítico</span> • <span className="text-amber-400">10-25% atenção</span> • <span className="text-emerald-400">&gt;25% bom</span>
                </div>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>
      
      {/* Progress bar */}
      <div className="mt-2 h-1 bg-muted/30 rounded-full overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", styles.bar)}
          style={{ width: `${Math.min(Math.max(conversionValue * 4, 2), 100)}%` }}
        />
      </div>
      
      {isBottleneck && (
        <div className="mt-2 flex items-center gap-1">
          <AlertTriangle className="h-3 w-3 text-rose-400" />
          <span className="text-[10px] text-rose-400 font-medium">Principal gargalo</span>
        </div>
      )}
    </div>
  );
}

export function SocialFunnelAnalysis({ 
  hasData, 
  funnelRates, 
  bottleneck,
  boostSpend = 0,
  newFollowers = 0,
  reach = 0,
  profileVisits = 0,
  linkClicks = 0,
  lostFollowers = 0,
}: SocialFunnelAnalysisProps) {
  const costPerFollower = newFollowers > 0 && boostSpend > 0 ? boostSpend / newFollowers : null;
  
  // Determine which step is the bottleneck based on metric name matching
  const isBottleneck = (step: string) => bottleneck.step.includes(step);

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
              Preencha números do mês para atualizar funil
            </p>
            <p className="text-xs text-foreground/30 mt-1">
              Leitura estratégica orientada à decisão
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const reachToProfileStatus = getStatusColor(funnelRates.reachToProfile, FUNNEL_THRESHOLDS.reachToProfile);
  const profileToLinkStatus = getStatusColor(funnelRates.profileToLink, FUNNEL_THRESHOLDS.profileToLink);
  const reachToFollowersStatus = getStatusColor(funnelRates.reachToFollowers, FUNNEL_THRESHOLDS.reachToFollowers);
  const profileToFollowersStatus = getStatusColor(funnelRates.profileToFollowers, FUNNEL_THRESHOLDS.profileToFollowers);
  const churnStatus = getChurnStatus(funnelRates.churnRate);

  return (
    <Card className="glass-card h-full">
      <CardHeader className="pb-3 pt-4 px-5">
        <CardTitle className="text-base font-medium flex items-center gap-2 text-foreground/90">
          <Target className="h-4 w-4 text-primary" />
          Leitura do Funil
        </CardTitle>
        <p className="text-xs text-foreground/50 mt-1">
          Leitura estratégica orientada à decisão
        </p>
      </CardHeader>
      
      <CardContent className="px-5 pb-5 space-y-3">
        {/* Main Funnel Metrics */}
        <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-primary" />
            <span className="text-xs font-medium text-foreground/70">Alcance</span>
          </div>
          <span className="text-2xl font-bold tabular-nums text-foreground mt-1 block">
            {reach.toLocaleString("pt-BR")}
          </span>
        </div>

        <FunnelCard
          icon={<Users className="h-4 w-4 text-orange-400" />}
          label="Visitas ao Perfil"
          value={profileVisits}
          conversionLabel="Alcance → Perfil"
          conversionValue={funnelRates.reachToProfile}
          tooltip={FUNNEL_TOOLTIPS.reachToProfile}
          status={reachToProfileStatus}
          isBottleneck={isBottleneck("Perfil")}
        />

        <FunnelCard
          icon={<Link className="h-4 w-4 text-yellow-400" />}
          label="Cliques no Link"
          value={linkClicks}
          conversionLabel="Perfil → Link"
          conversionValue={funnelRates.profileToLink}
          tooltip={FUNNEL_TOOLTIPS.profileToLink}
          status={profileToLinkStatus}
          isBottleneck={isBottleneck("Link")}
        />

        <FunnelCard
          icon={<UserPlus className="h-4 w-4 text-emerald-400" />}
          label="Novos Seguidores no Período"
          value={newFollowers}
          conversionLabel="Alcance → Seguidores"
          conversionValue={funnelRates.reachToFollowers}
          tooltip={FUNNEL_TOOLTIPS.reachToFollowers}
          status={reachToFollowersStatus}
          isBottleneck={isBottleneck("Seguidores")}
        />

        {/* Interest metric */}
        <div className="p-3 rounded-lg bg-muted/30 border border-border/30">
          <div className="flex items-center justify-between mb-1">
            <div>
              <span className="text-xs font-medium text-foreground/70 block">Interesse ao entrar no perfil</span>
              <span className="text-[10px] text-foreground/40">
                Relação entre Visitas ao Perfil e Novos Seguidores
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Badge variant="outline" className={cn("text-xs px-1.5 py-0 h-5 font-semibold tabular-nums", statusStyles[profileToFollowersStatus].badge)}>
                {funnelRates.profileToFollowers.toFixed(1)}%
              </Badge>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <HelpCircle className="h-3.5 w-3.5 text-foreground/30 cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent side="left" className="max-w-[280px] bg-popover border-border">
                    <p className="text-xs leading-relaxed">{FUNNEL_TOOLTIPS.profileToFollowers}</p>
                    <div className="mt-2 pt-2 border-t border-border/50 text-[10px] text-foreground/60">
                      <span className="text-red-400">0-10% crítico</span> • <span className="text-amber-400">10-25% atenção</span> • <span className="text-emerald-400">&gt;25% bom</span>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          </div>
        </div>

        {/* Churn Rate */}
        <div className="p-3 rounded-lg bg-muted/30 border border-border/30">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-foreground/70 block">Taxa de Churn</span>
              <span className="text-[10px] text-foreground/40">
                Seguidores perdidos ÷ Novos seguidores × 100
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className={cn("text-lg font-bold tabular-nums", statusStyles[churnStatus].text)}>
                {funnelRates.churnRate.toFixed(1)}%
              </span>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <HelpCircle className="h-3.5 w-3.5 text-foreground/30 cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent side="left" className="max-w-[280px] bg-popover border-border">
                    <p className="text-xs leading-relaxed">{FUNNEL_TOOLTIPS.churnRate}</p>
                    <div className="mt-2 pt-2 border-t border-border/50 text-[10px] text-foreground/60">
                      <span className="text-emerald-400">0-5% bom</span> • <span className="text-amber-400">6-10% atenção</span> • <span className="text-red-400">&gt;10% crítico</span>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          </div>
          <div className="mt-1.5 text-[10px] text-foreground/40 font-mono">
            {lostFollowers.toLocaleString("pt-BR")} perdidos ÷ {newFollowers.toLocaleString("pt-BR")} novos
          </div>
        </div>

        {/* Cost per Follower */}
        <div className="p-3 rounded-lg bg-muted/30 border border-border/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-foreground/40" />
              <div>
                <span className="text-xs font-medium text-foreground/70 block">Custo por Seguidor</span>
                <span className="text-[10px] text-foreground/40">
                  Impulsionamento ÷ Novos seguidores
                </span>
              </div>
            </div>
            <span className="text-lg font-bold tabular-nums text-foreground">
              {costPerFollower !== null ? `R$ ${costPerFollower.toFixed(2)}` : "—"}
            </span>
          </div>
          <div className="mt-1.5 text-[10px] text-foreground/40 font-mono">
            R$ {boostSpend.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} ÷ {newFollowers.toLocaleString("pt-BR")} seguidores
          </div>
        </div>

        {/* Bottleneck Alert */}
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-400 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-xs font-semibold text-rose-400">Gargalo do mês</p>
              <p className="text-xs text-foreground/60 mt-0.5">
                Maior perda no funil: <span className="font-medium text-foreground/80">{bottleneck.step}</span>
              </p>
              <p className="text-[10px] text-foreground/40 mt-1">
                Taxa de conversão: <span className="font-medium">{bottleneck.rate.toFixed(1)}%</span>
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
