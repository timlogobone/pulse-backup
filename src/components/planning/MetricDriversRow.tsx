import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, Percent, DollarSign, MousePointerClick, Users } from "lucide-react";
import { PlanDrivers } from "@/hooks/usePlanningData";
import { formatCurrency, formatPercent } from "@/lib/constants";

interface MetricDriversRowProps {
  drivers: PlanDrivers | null;
  totalRevenue: number;
  totalSpend: number;
  avgSessions: number;
}

export function MetricDriversRow({ drivers, totalRevenue, totalSpend, avgSessions }: MetricDriversRowProps) {
  const roas = totalSpend > 0 ? totalRevenue / totalSpend : 0;
  
  const metrics = [
    {
      label: "% RETENÇÃO",
      value: drivers?.retention_rate ? formatPercent(drivers.retention_rate, 1) : "-",
      icon: Users,
      color: "text-chart-1",
    },
    {
      label: "% APROVAÇÃO",
      value: drivers?.approval_rate ? formatPercent(drivers.approval_rate, 1) : "-",
      icon: Percent,
      color: "text-chart-2",
    },
    {
      label: "TICKET MÉDIO",
      value: drivers?.avg_ticket ? formatCurrency(drivers.avg_ticket) : "-",
      icon: DollarSign,
      color: "text-chart-3",
    },
    {
      label: "TX. CONVERSÃO",
      value: drivers?.conversion_rate ? formatPercent(drivers.conversion_rate, 2) : "-",
      icon: MousePointerClick,
      color: "text-chart-4",
    },
    {
      label: "CPS MÍDIA",
      value: drivers?.cps_media ? formatCurrency(drivers.cps_media) : "-",
      icon: TrendingUp,
      color: "text-chart-5",
    },
    {
      label: "SESSÕES/MÊS",
      value: avgSessions > 0 ? avgSessions.toLocaleString("pt-BR") : "-",
      icon: MousePointerClick,
      color: "text-primary",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      {metrics.map((metric) => {
        const Icon = metric.icon;
        return (
          <Card key={metric.label} className="glass-card border-border/30">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <Icon className={`h-4 w-4 ${metric.color}`} />
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  {metric.label}
                </span>
              </div>
              <div className="text-lg font-bold text-foreground">
                {metric.value}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                MÉTRICAS DRIVERS
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
