import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Users, TrendingUp, Clock, AlertTriangle, UserX, UserMinus } from "lucide-react";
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
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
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
    },
    {
      label: "Clientes Recorrentes",
      value: `${kpis.recurringPct.toFixed(1)}%`,
      subValue: `${kpis.recurringCustomers.toLocaleString("pt-BR")} clientes`,
      icon: TrendingUp,
      color: "text-emerald-500",
      bgColor: "bg-emerald-500/10",
    },
    {
      label: "Receita Recorrente",
      value: formatCurrency(kpis.revenueRecurring),
      subValue: `vs ${formatCurrency(kpis.revenueNew)} novos`,
      icon: TrendingUp,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
    },
    {
      label: "Ticket Médio Recorrente",
      value: formatCurrency(kpis.avgTicketRecurring),
      subValue: "Clientes 2+ pedidos",
      icon: TrendingUp,
      color: "text-violet-500",
      bgColor: "bg-violet-500/10",
    },
    {
      label: "Tempo até 2ª Compra",
      value: formatDays(kpis.avgTimeToSecondOrder),
      subValue: kpis.avgTimeToThirdOrder ? `3ª: ${formatDays(kpis.avgTimeToThirdOrder)}` : "—",
      icon: Clock,
      color: "text-amber-500",
      bgColor: "bg-amber-500/10",
    },
    {
      label: "Clientes em Risco",
      value: `${kpis.customersAtRiskPct.toFixed(1)}%`,
      subValue: `${kpis.customersAtRisk.toLocaleString("pt-BR")} clientes`,
      icon: AlertTriangle,
      color: "text-orange-500",
      bgColor: "bg-orange-500/10",
    },
    {
      label: "Clientes Perdidos",
      value: `${kpis.customersLostPct.toFixed(1)}%`,
      subValue: `${kpis.customersLost.toLocaleString("pt-BR")} clientes`,
      icon: UserX,
      color: "text-red-500",
      bgColor: "bg-red-500/10",
    },
    {
      label: "One-Timers",
      value: `${kpis.oneTimersPct.toFixed(1)}%`,
      subValue: `${kpis.oneTimers.toLocaleString("pt-BR")} só compraram 1x`,
      icon: UserMinus,
      color: "text-slate-500",
      bgColor: "bg-slate-500/10",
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
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {cards.map((card) => (
        <Card key={card.label} className="glass-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className={cn("p-1.5 rounded-lg", card.bgColor)}>
                <card.icon className={cn("h-4 w-4", card.color)} />
              </div>
              <span className="text-xs text-foreground/60 font-medium">{card.label}</span>
            </div>
            <p className="text-2xl font-bold text-foreground">{card.value}</p>
            <p className="text-xs text-foreground/50 mt-0.5">{card.subValue}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
