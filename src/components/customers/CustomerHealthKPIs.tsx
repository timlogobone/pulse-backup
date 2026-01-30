import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Users, TrendingUp, Clock, AlertTriangle, UserX, UserMinus, Info } from "lucide-react";
import { HealthKPIs } from "@/hooks/useCustomerIntelligence";
import { cn } from "@/lib/utils";

interface CustomerHealthKPIsProps {
  kpis: HealthKPIs;
  isLoading?: boolean;
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};

const formatDays = (value: number | null) => {
  if (value === null) return "—";
  return `${Math.round(value)} dias`;
};

export function CustomerHealthKPIs({ kpis, isLoading }: CustomerHealthKPIsProps) {
  const cards = [
    {
      label: "Total de Clientes",
      value: kpis.totalCustomers.toLocaleString("pt-BR"),
      subValue: `${kpis.activeCustomers.toLocaleString("pt-BR")} ativos (90d)`,
      icon: Users,
      color: "text-primary",
      bgColor: "bg-primary/10",
      tooltip: "Número total de clientes únicos que já compraram. 'Ativos' são aqueles que compraram nos últimos 90 dias. Compare com períodos anteriores para avaliar crescimento da base.",
    },
    {
      label: "Clientes Recorrentes",
      value: `${kpis.recurringPct.toFixed(1)}%`,
      subValue: `${kpis.recurringCustomers.toLocaleString("pt-BR")} clientes`,
      icon: TrendingUp,
      color: "text-emerald-500",
      bgColor: "bg-emerald-500/10",
      tooltip: "Percentual de clientes com 2+ pedidos. Meta saudável: >25%. Indica qualidade da aquisição e capacidade de fidelização. Se baixo, foque em programas de recompra e pós-venda.",
    },
    {
      label: "Receita Recorrente",
      value: formatCurrency(kpis.revenueRecurring),
      subValue: `vs ${formatCurrency(kpis.revenueNew)} novos`,
      icon: TrendingUp,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
      tooltip: "Receita gerada por clientes recorrentes (2+ pedidos) vs novos (1 pedido). Negócios maduros têm >50% de receita vindo de recorrentes. Alta dependência de novos indica vulnerabilidade.",
    },
    {
      label: "Ticket Médio Recorrente",
      value: formatCurrency(kpis.avgTicketRecurring),
      subValue: "Clientes 2+ pedidos",
      icon: TrendingUp,
      color: "text-violet-500",
      bgColor: "bg-violet-500/10",
      tooltip: "Valor médio por pedido de clientes recorrentes. Geralmente maior que novos (confiança estabelecida). Compare com ticket de novos para medir potencial de upsell.",
    },
    {
      label: "Tempo até 2ª Compra",
      value: formatDays(kpis.avgTimeToSecondOrder),
      subValue: kpis.avgTimeToThirdOrder ? `3ª: ${formatDays(kpis.avgTimeToThirdOrder)}` : "—",
      icon: Clock,
      color: "text-amber-500",
      bgColor: "bg-amber-500/10",
      tooltip: "Tempo médio entre 1ª e 2ª compra. Janela crítica para ativação. Se >60 dias, suas campanhas de recompra precisam ser mais agressivas. Ideal: <45 dias para e-commerce.",
    },
    {
      label: "Clientes em Risco",
      value: `${kpis.customersAtRiskPct.toFixed(1)}%`,
      subValue: `${kpis.customersAtRisk.toLocaleString("pt-BR")} clientes`,
      icon: AlertTriangle,
      color: "text-orange-500",
      bgColor: "bg-orange-500/10",
      tooltip: "Clientes recorrentes (2+ pedidos) que não compram há 60-90 dias. São os mais valiosos para recuperar pois já demonstraram fidelidade. Priorize campanhas de winback.",
    },
    {
      label: "Clientes Perdidos",
      value: `${kpis.customersLostPct.toFixed(1)}%`,
      subValue: `${kpis.customersLost.toLocaleString("pt-BR")} clientes`,
      icon: UserX,
      color: "text-red-500",
      bgColor: "bg-red-500/10",
      tooltip: "Clientes que não compram há mais de 90 dias. Difícil reativação, mas campanhas com ofertas agressivas podem recuperar parte. Custo de reativação geralmente menor que aquisição.",
    },
    {
      label: "One-Timers",
      value: `${kpis.oneTimersPct.toFixed(1)}%`,
      subValue: `${kpis.oneTimers.toLocaleString("pt-BR")} só compraram 1x`,
      icon: UserMinus,
      color: "text-slate-500",
      bgColor: "bg-slate-500/10",
      tooltip: "Clientes com apenas 1 pedido. Meta saudável: <60%. Alto índice indica problemas na experiência pós-compra, produto ou precificação. Implemente automações de 2ª compra.",
    },
  ];

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Card key={i} className="glass-card animate-pulse">
            <CardContent className="p-4">
              <div className="h-4 bg-muted rounded w-24 mb-2" />
              <div className="h-8 bg-muted rounded w-16 mb-1" />
              <div className="h-3 bg-muted rounded w-20" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {cards.map((card) => (
          <Tooltip key={card.label}>
            <TooltipTrigger asChild>
              <Card className="glass-card cursor-help transition-all hover:border-primary/30">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className={cn("p-1.5 rounded-lg", card.bgColor)}>
                      <card.icon className={cn("h-4 w-4", card.color)} />
                    </div>
                    <span className="text-xs text-foreground/60 font-medium flex-1">{card.label}</span>
                    <Info className="h-3 w-3 text-foreground/30" />
                  </div>
                  <p className="text-2xl font-bold text-foreground tabular-nums">{card.value}</p>
                  <p className="text-xs text-foreground/50 mt-0.5">{card.subValue}</p>
                </CardContent>
              </Card>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-xs text-sm">
              <p>{card.tooltip}</p>
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  );
}
