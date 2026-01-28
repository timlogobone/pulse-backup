import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { BarChart3, HelpCircle, Users, Link2, UserPlus, UserMinus, DollarSign } from "lucide-react";
import { SocialInstagramData } from "@/hooks/useSocialInstagram";

interface SocialMonthlyCheckinProps {
  month: number;
  year: number;
  data: Partial<SocialInstagramData>;
  onChange: (field: keyof SocialInstagramData, value: number) => void;
}

const MONTHS = [
  "", "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

interface InputFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  tooltip: string;
  icon: React.ReactNode;
}

function InputField({ label, value, onChange, tooltip, icon }: InputFieldProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Label className="text-sm text-foreground/80">{label}</Label>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <HelpCircle className="h-3.5 w-3.5 text-foreground/40 cursor-help" />
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-[250px]">
              <p className="text-xs">{tooltip}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      <div className="relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/40">
          {icon}
        </div>
        <Input
          type="number"
          min={0}
          value={value || ""}
          onChange={(e) => onChange(parseInt(e.target.value) || 0)}
          className="pl-10 tabular-nums"
          placeholder="0"
        />
      </div>
    </div>
  );
}

export function SocialMonthlyCheckin({ month, year, data, onChange }: SocialMonthlyCheckinProps) {
  const monthName = MONTHS[month] || `Mês ${month}`;

  return (
    <Card className="glass-card h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-primary" />
          Dados do Instagram — {monthName} {year}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Alcance Section */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground/90 uppercase tracking-wide">
            Alcance
          </h4>
          <InputField
            label="Contas alcançadas"
            value={data.reach || 0}
            onChange={(v) => onChange("reach", v)}
            tooltip="Disponível em Instagram Insights > Conteúdo > Contas alcançadas"
            icon={<Users className="h-4 w-4" />}
          />
        </div>

        {/* Interesse Section */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground/90 uppercase tracking-wide">
            Interesse
          </h4>
          <div className="space-y-4">
            <InputField
              label="Visitas ao perfil"
              value={data.profile_visits || 0}
              onChange={(v) => onChange("profile_visits", v)}
              tooltip="Disponível em Instagram Insights > Sua conta > Contas que visitaram o perfil"
              icon={<Users className="h-4 w-4" />}
            />
            <InputField
              label="Cliques no link da bio"
              value={data.link_clicks || 0}
              onChange={(v) => onChange("link_clicks", v)}
              tooltip="Disponível em Instagram Insights > Sua conta > Toques no link"
              icon={<Link2 className="h-4 w-4" />}
            />
          </div>
        </div>

        {/* Crescimento Section */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground/90 uppercase tracking-wide">
            Crescimento
          </h4>
          <div className="space-y-4">
            <InputField
              label="Novos seguidores"
              value={data.new_followers || 0}
              onChange={(v) => onChange("new_followers", v)}
              tooltip="Disponível em Instagram Insights > Total de seguidores > Novos seguidores"
              icon={<UserPlus className="h-4 w-4" />}
            />
            <InputField
              label="Seguidores perdidos"
              value={data.lost_followers || 0}
              onChange={(v) => onChange("lost_followers", v)}
              tooltip="Disponível em Instagram Insights > Total de seguidores > Deixaram de seguir"
              icon={<UserMinus className="h-4 w-4" />}
            />
          </div>
        </div>

        {/* Optional: Boost Spend */}
        <div className="space-y-3 pt-2 border-t border-border/50">
          <h4 className="text-sm font-semibold text-foreground/70 uppercase tracking-wide">
            Investimento (opcional)
          </h4>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Label className="text-sm text-foreground/80">Gasto em impulsionamento</Label>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <HelpCircle className="h-3.5 w-3.5 text-foreground/40 cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-[250px]">
                    <p className="text-xs">Valor total gasto em impulsionamento de posts no mês</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <div className="relative">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/40">
                <DollarSign className="h-4 w-4" />
              </div>
              <Input
                type="number"
                min={0}
                step={0.01}
                value={data.boost_spend || ""}
                onChange={(e) => onChange("boost_spend", parseFloat(e.target.value) || 0)}
                className="pl-10 tabular-nums"
                placeholder="0,00"
              />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
