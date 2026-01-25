import React from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface WeeklyMetricsData {
  week: number;
  label: string;
  revenue: number;
  spend: number;
  orders: number;
  sessions: number;
  roas: number | null;
  convRate: number | null;
  daysWithData: number;
}

interface WeeklyMetricsTooltipProps {
  data: WeeklyMetricsData;
  children: React.ReactNode;
}

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};

const formatNumber = (value: number, decimals = 0): string => {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
};

export function WeeklyMetricsTooltip({ data, children }: WeeklyMetricsTooltipProps) {
  const ticket = data.orders > 0 ? data.revenue / data.orders : null;
  const cps = data.sessions > 0 ? data.spend / data.sessions : null;

  return (
    <TooltipProvider>
      <Tooltip delayDuration={200}>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent 
          className="w-56 p-3" 
          side="left" 
          align="center"
        >
          <div className="space-y-2">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border/50 pb-2">
              <span className="text-xs font-bold text-purple-400">
                Semana {data.week} ({data.label})
              </span>
              <span className="text-[10px] text-muted-foreground">
                {data.daysWithData} dia{data.daysWithData !== 1 ? "s" : ""} com dados
              </span>
            </div>

            {/* Metrics Grid */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-foreground/70">Receita</span>
                <span className="font-medium tabular-nums text-emerald-400">
                  {formatCurrency(data.revenue)}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-foreground/70">Investimento</span>
                <span className="font-medium tabular-nums text-rose-400">
                  {formatCurrency(data.spend)}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-foreground/70">Pedidos</span>
                <span className="font-medium tabular-nums">
                  {formatNumber(data.orders)}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-foreground/70">Sessões</span>
                <span className="font-medium tabular-nums">
                  {formatNumber(data.sessions)}
                </span>
              </div>
            </div>

            {/* Derived Metrics */}
            <div className="space-y-1.5 pt-2 border-t border-border/50">
              <div className="flex items-center justify-between text-xs">
                <span className="text-foreground/70">ROAS</span>
                <span className="font-bold tabular-nums text-purple-400">
                  {data.roas !== null ? `${formatNumber(data.roas, 2)}x` : "-"}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-foreground/70">Conv%</span>
                <span className="font-medium tabular-nums">
                  {data.convRate !== null ? `${formatNumber(data.convRate, 2)}%` : "-"}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-foreground/70">Ticket Médio</span>
                <span className="font-medium tabular-nums">
                  {ticket !== null ? formatCurrency(ticket) : "-"}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-foreground/70">CPS</span>
                <span className="font-medium tabular-nums">
                  {cps !== null ? formatCurrency(cps) : "-"}
                </span>
              </div>
            </div>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
