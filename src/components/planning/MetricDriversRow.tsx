import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, Percent, DollarSign, MousePointerClick, Users, Sparkles, CreditCard } from "lucide-react";
import { MonthDriver, CalculatedMetrics } from "@/hooks/useMonthDrivers";
import { formatCurrency, formatPercentRaw, MONTH_NAMES } from "@/lib/constants";

interface MetricDriversRowProps {
  monthDriver: Partial<MonthDriver> | null;
  calculatedMetrics: CalculatedMetrics | null;
  selectedMonth: number;
}

export function MetricDriversRow({ monthDriver, calculatedMetrics, selectedMonth }: MetricDriversRowProps) {
  const metrics = [
    {
      label: "% RETENÇÃO",
      value: monthDriver?.retention_rate != null ? formatPercentRaw(monthDriver.retention_rate, 1) : "-",
      icon: Users,
      color: "text-amber-500",
    },
    {
      label: "% APROVAÇÃO",
      value: monthDriver?.approval_rate != null ? formatPercentRaw(monthDriver.approval_rate, 1) : "-",
      icon: Percent,
      color: "text-amber-500",
    },
    {
      label: "TICKET MÉDIO",
      value: monthDriver?.ticket != null ? formatCurrency(monthDriver.ticket) : "-",
      icon: DollarSign,
      color: "text-amber-500",
    },
    {
      label: "TX. CONVERSÃO",
      value: monthDriver?.conv_rate != null ? formatPercentRaw(monthDriver.conv_rate, 2) : "-",
      icon: MousePointerClick,
      color: "text-amber-500",
    },
    {
      label: "CPS MÍDIA",
      value: monthDriver?.cps_media != null ? formatCurrency(monthDriver.cps_media) : "-",
      icon: TrendingUp,
      color: "text-amber-500",
    },
    {
      label: "SESSÕES ORGÂNICAS",
      value: monthDriver?.sessions_organic != null 
        ? monthDriver.sessions_organic.toLocaleString("pt-BR") 
        : "-",
      icon: Sparkles,
      color: "text-amber-500",
    },
    {
      label: "INVEST. TOTAL",
      value: calculatedMetrics?.spend_total != null 
        ? formatCurrency(calculatedMetrics.spend_total) 
        : "-",
      icon: CreditCard,
      color: "text-primary",
      isKey: true,
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-muted-foreground">
          Métricas Drivers - {MONTH_NAMES[selectedMonth - 1]}
        </span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          const isKey = 'isKey' in metric && metric.isKey;
          
          return (
            <Card 
              key={metric.label} 
              className={`glass-card ${isKey ? 'border-primary/30 bg-primary/5' : 'border-amber-500/20 bg-amber-500/5'}`}
            >
              <CardContent className="p-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <Icon className={`h-3.5 w-3.5 ${metric.color}`} />
                  <span className="text-[9px] font-semibold text-foreground/70 uppercase tracking-wider">
                    {metric.label}
                  </span>
                </div>
                <div className="text-lg font-semibold text-foreground tabular-nums text-center">
                  {metric.value}
                </div>
                <div className={`text-[9px] mt-1 font-medium uppercase text-center ${isKey ? 'text-primary/80' : 'text-amber-500/80'}`}>
                  {isKey ? 'KEY' : 'DRIVER'}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
