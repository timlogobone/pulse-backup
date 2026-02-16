import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { AlertTriangle, CheckCircle, Info, Zap, ArrowRight } from "lucide-react";
import type { Alert } from "@/hooks/useDailySummary";

interface Props {
  alerts: Alert[];
}

export function AlertsBlock({ alerts }: Props) {
  if (alerts.length === 0) return null;

  const iconMap = {
    danger: AlertTriangle,
    warning: AlertTriangle,
    success: CheckCircle,
    info: Info,
  };
  const colorMap = {
    danger: "text-red-500 bg-red-500/10 border-red-500/20",
    warning: "text-amber-500 bg-amber-500/10 border-amber-500/20",
    success: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20",
    info: "text-blue-500 bg-blue-500/10 border-blue-500/20",
  };
  const severityOrder = { danger: 0, warning: 1, info: 2, success: 3 };
  const sorted = [...alerts].sort((a, b) => severityOrder[a.type] - severityOrder[b.type]);

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Zap className="h-4 w-4 text-chart-4" />
          Alertas & Anomalias
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {sorted.map((alert, i) => {
            const Icon = iconMap[alert.type];
            return (
              <div key={i} className={cn("flex flex-col gap-2 p-3 rounded-lg border", colorMap[alert.type])}>
                <div className="flex items-start gap-2">
                  <Icon className="h-4 w-4 mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{alert.title}</p>
                    <p className="text-xs opacity-80">{alert.message}</p>
                  </div>
                </div>
                {alert.action && (
                  <div className="flex items-center gap-1.5 ml-6 text-xs opacity-70">
                    <ArrowRight className="h-3 w-3 shrink-0" />
                    <span>{alert.action}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
