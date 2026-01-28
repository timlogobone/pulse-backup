import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Sparkles, HelpCircle } from "lucide-react";
import { SocialInstagramData, FunnelRates } from "@/hooks/useSocialInstagram";
import { Badge } from "@/components/ui/badge";
import { VariationBadge } from "@/components/shared/VariationBadge";

interface SocialMonthlyCheckinProps {
  month: number;
  year: number;
  data: Partial<SocialInstagramData>;
  previousMonthData?: SocialInstagramData;
  onChange: (field: keyof SocialInstagramData, value: number) => void;
  funnelRates?: FunnelRates;
}

const MONTHS = [
  "", "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

interface InputRowProps {
  label: string;
  value: number;
  previousValue?: number;
  onChange: (value: number) => void;
  tooltip: string;
  percentBadge?: string;
}

function InputRow({ label, value, previousValue, onChange, tooltip, percentBadge }: InputRowProps) {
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
        <Input
          type="number"
          min={0}
          value={value || ""}
          onChange={(e) => onChange(parseInt(e.target.value) || 0)}
          className="w-24 h-8 text-sm tabular-nums text-right bg-background border-border"
          placeholder="0"
        />
      </div>
    </div>
  );
}

export function SocialMonthlyCheckin({ month, year, data, previousMonthData, onChange, funnelRates }: SocialMonthlyCheckinProps) {
  const monthName = MONTHS[month] || `Mês ${month}`;
  const hasData = (data.reach || 0) > 0;
  const hasPreviousData = previousMonthData && (previousMonthData.reach || 0) > 0;

  return (
    <Card className="glass-card h-full">
      <CardHeader className="pb-2 pt-4 px-5">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-medium flex items-center gap-2 text-foreground/90">
            <Sparkles className="h-4 w-4 text-primary" />
            Dados do Instagram — {monthName} {year}
          </CardTitle>
          <Badge 
            variant="outline" 
            className={`text-[10px] px-2 py-0.5 ${
              hasData 
                ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30" 
                : "bg-amber-500/10 text-amber-500 border-amber-500/30"
            }`}
          >
            {hasData ? "Dados preenchidos" : "Dados não preenchidos"}
          </Badge>
        </div>
        <p className="text-xs text-foreground/50 mt-1">
          {hasPreviousData 
            ? `Comparando com ${MONTHS[previousMonthData?.month || 0]} (mês anterior)`
            : "Preencha os números do mês para atualizar funil"
          }
        </p>
      </CardHeader>
      
      <CardContent className="px-5 pb-5 space-y-4">
        {/* Alcance Section */}
        <div className="space-y-1">
          <div className="flex items-center gap-2 pb-1 border-b border-border/50">
            <div className="w-1 h-4 bg-red-500 rounded-full" />
            <h4 className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">Alcance</h4>
          </div>
          <p className="text-[10px] text-foreground/50 italic">Dados disponíveis no Instagram Insights</p>
          <InputRow
            label="Contas alcançadas"
            value={data.reach || 0}
            previousValue={previousMonthData?.reach}
            onChange={(v) => onChange("reach", v)}
            tooltip="Instagram Insights > Conteúdo > Contas alcançadas (últimos 30 dias)"
          />
        </div>

        {/* Interesse Section */}
        <div className="space-y-1">
          <div className="flex items-center gap-2 pb-1 border-b border-border/50">
            <div className="w-1 h-4 bg-orange-500 rounded-full" />
            <h4 className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">Interesse</h4>
          </div>
          <p className="text-[10px] text-foreground/50 italic">Dados disponíveis no Instagram Insights</p>
          <InputRow
            label="Visitas ao perfil"
            value={data.profile_visits || 0}
            previousValue={previousMonthData?.profile_visits}
            onChange={(v) => onChange("profile_visits", v)}
            tooltip="Instagram Insights > Sua conta > Contas que visitaram o perfil"
            percentBadge={funnelRates ? `${funnelRates.reachToProfile.toFixed(1)}%` : undefined}
          />
          <InputRow
            label="Cliques no link da bio"
            value={data.link_clicks || 0}
            previousValue={previousMonthData?.link_clicks}
            onChange={(v) => onChange("link_clicks", v)}
            tooltip="Instagram Insights > Sua conta > Toques no link externo"
            percentBadge={funnelRates ? `${funnelRates.profileToLink.toFixed(1)}%` : undefined}
          />
        </div>

        {/* Crescimento Section */}
        <div className="space-y-1">
          <div className="flex items-center gap-2 pb-1 border-b border-border/50">
            <div className="w-1 h-4 bg-emerald-500 rounded-full" />
            <h4 className="text-xs font-semibold text-foreground/70 uppercase tracking-wide">Crescimento</h4>
          </div>
          <p className="text-[10px] text-foreground/50 italic">Dados disponíveis no Instagram Insights</p>
          <InputRow
            label="Novos seguidores no período"
            value={data.new_followers || 0}
            previousValue={previousMonthData?.new_followers}
            onChange={(v) => onChange("new_followers", v)}
            tooltip="Instagram Insights > Total de seguidores > Novos seguidores"
            percentBadge={funnelRates ? `${funnelRates.reachToFollowers.toFixed(2)}%` : undefined}
          />
          <InputRow
            label="Seguidores perdidos"
            value={data.lost_followers || 0}
            previousValue={previousMonthData?.lost_followers}
            onChange={(v) => onChange("lost_followers", v)}
            tooltip="Instagram Insights > Total de seguidores > Deixaram de seguir"
            percentBadge={funnelRates ? `${funnelRates.churnRate.toFixed(1)}%` : undefined}
          />
        </div>

        {/* Investment Section - more subtle */}
        <div className="space-y-1 pt-2 border-t border-border/30">
          <div className="flex items-center gap-2 pb-1">
            <div className="w-1 h-4 bg-purple-500/50 rounded-full" />
            <h4 className="text-xs font-medium text-foreground/50 uppercase tracking-wide">Investimento (opcional)</h4>
          </div>
          <InputRow
            label="Gasto em impulsionamento"
            value={data.boost_spend || 0}
            previousValue={previousMonthData?.boost_spend}
            onChange={(v) => onChange("boost_spend", v)}
            tooltip="Valor total investido em impulsionamento de posts no mês (R$)"
          />
        </div>
      </CardContent>
    </Card>
  );
}