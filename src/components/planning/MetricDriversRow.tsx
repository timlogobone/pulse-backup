import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, Percent, DollarSign, MousePointerClick, Users, Sparkles } from "lucide-react";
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
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-muted-foreground">
          Métricas Drivers - {MONTH_NAMES[selectedMonth - 1]}
        </span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Card key={metric.label} className="glass-card border-amber-500/20 bg-amber-500/5">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Icon className={`h-4 w-4 ${metric.color}`} />
                  <span className="text-[10px] font-semibold text-foreground/70 uppercase tracking-wider">
                    {metric.label}
                  </span>
                </div>
                <div className="text-xl font-semibold text-foreground tabular-nums">
                  {metric.value}
                </div>
                <div className="text-[10px] text-amber-500/80 mt-1 font-medium uppercase">
                  DRIVER
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}