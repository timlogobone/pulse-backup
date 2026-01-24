import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Zap, Target, TrendingUp } from "lucide-react";
import { MonthPacingData } from "@/hooks/useMonthPacing";
import { cn } from "@/lib/utils";

interface SuggestedActionsProps {
  data: MonthPacingData;
  onCreateTask?: (title: string, description: string, iceScore: number) => void;
}

interface Action {
  title: string;
  description: string;
  iceScore: number;
  impact: "high" | "medium" | "low";
  icon: React.ElementType;
}

function generateActions(data: MonthPacingData): Action[] {
  const actions: Action[] = [];
  const { mtd, target, projection } = data;

  // Action based on status
  if (projection.status === "behind") {
    actions.push({
      title: "Aumentar investimento em mídia",
      description: `Incrementar budget em 20% para acelerar captação e compensar gap de R$ ${projection.gapToTarget.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`,
      iceScore: 8.5,
      impact: "high",
      icon: TrendingUp,
    });

    actions.push({
      title: "Ativar campanha de retargeting",
      description: "Recuperar visitantes que abandonaram carrinho nos últimos 7 dias com oferta especial",
      iceScore: 7.8,
      impact: "high",
      icon: Target,
    });
  }

  // ROAS optimization
  if (target.roasPlan > 0 && mtd.roas < target.roasPlan) {
    actions.push({
      title: "Otimizar canais de mídia",
      description: "Pausar campanhas com ROAS < 2x e redistribuir budget para canais mais eficientes",
      iceScore: 8.0,
      impact: "high",
      icon: Zap,
    });
  }

  // Default actions if none generated
  if (actions.length === 0) {
    actions.push({
      title: "Revisar mix de produtos",
      description: "Analisar produtos com maior margem e aumentar exposição em campanhas",
      iceScore: 6.5,
      impact: "medium",
      icon: Target,
    });

    actions.push({
      title: "Testar novos criativos",
      description: "Criar 3 variações de anúncios para identificar melhor performance",
      iceScore: 6.0,
      impact: "medium",
      icon: Zap,
    });
  }

  // Always suggest monitoring
  actions.push({
    title: "Configurar alertas diários",
    description: "Criar rotina de monitoramento às 10h para acompanhar pacing do dia anterior",
    iceScore: 5.5,
    impact: "low",
    icon: Target,
  });

  return actions.slice(0, 3);
}

export function SuggestedActions({ data, onCreateTask }: SuggestedActionsProps) {
  const actions = generateActions(data);

  const impactConfig = {
    high: "bg-rose-500/20 text-rose-500 border-rose-500/30",
    medium: "bg-amber-500/20 text-amber-500 border-amber-500/30",
    low: "bg-blue-500/20 text-blue-500 border-blue-500/30",
  };

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Zap className="h-5 w-5" />
          Ações Sugeridas
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {actions.map((action, index) => {
          const Icon = action.icon;

          return (
            <div
              key={index}
              className="p-4 rounded-lg border border-border/50 bg-muted/20 hover:bg-muted/30 transition-colors"
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Icon className="h-4 w-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <h4 className="font-medium">{action.title}</h4>
                    <Badge variant="outline" className={cn("text-xs", impactConfig[action.impact])}>
                      Impacto {action.impact === "high" ? "Alto" : action.impact === "medium" ? "Médio" : "Baixo"}
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      ICE: {action.iceScore.toFixed(1)}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">{action.description}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onCreateTask?.(action.title, action.description, action.iceScore)}
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Criar Tarefa
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
