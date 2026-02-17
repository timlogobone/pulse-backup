import React, { useMemo } from "react";
import { AlertTriangle, TrendingDown, TrendingUp, DollarSign, Eye, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { DailyKPI } from "@/hooks/useDailyData";
import { parseISO, getDay } from "date-fns";

interface AnomalyAlertsProps {
  allDays: DailyKPI[];
  currentDay: number;
  daysInMonth: number;
  plannedSpend?: number;
  mtdSpend: number;
}

interface Anomaly {
  id: string;
  icon: React.ElementType;
  label: string;
  severity: "warning" | "critical" | "info";
}

function formatCurrency(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

// Get last 4 occurrences of the same weekday
function getSameWeekdayHistory(days: DailyKPI[], targetDate: string): DailyKPI[] {
  const target = parseISO(targetDate);
  const targetWeekday = getDay(target);
  return days
    .filter((d) => {
      const date = parseISO(d.date);
      return getDay(date) === targetWeekday && d.date < targetDate && (d.revenue > 0 || d.spend > 0);
    })
    .slice(-4);
}

function avg(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function AnomalyAlerts({ allDays, currentDay, daysInMonth, plannedSpend, mtdSpend }: AnomalyAlertsProps) {
  const anomalies = useMemo(() => {
    const results: Anomaly[] = [];
    const daysWithData = allDays.filter((d) => d.revenue > 0 || d.spend > 0);
    if (daysWithData.length < 3) return results;

    const yesterday = daysWithData[daysWithData.length - 1];
    if (!yesterday) return results;

    const weekdayHistory = getSameWeekdayHistory(daysWithData, yesterday.date);
    const weekdayLabel = parseISO(yesterday.date).toLocaleDateString("pt-BR", { weekday: "long" });

    // 1. CPS spike > 20% vs same weekday avg
    if (yesterday.cps && yesterday.cps > 0 && weekdayHistory.length >= 2) {
      const avgCps = avg(weekdayHistory.map((d) => d.cps || 0).filter((v) => v > 0));
      if (avgCps > 0) {
        const pctChange = ((yesterday.cps - avgCps) / avgCps) * 100;
        if (pctChange > 20) {
          results.push({
            id: "cps-spike",
            icon: TrendingUp,
            label: `CPS +${pctChange.toFixed(0)}% vs média de ${weekdayLabel}s`,
            severity: pctChange > 40 ? "critical" : "warning",
          });
        }
      }
    }

    // 2. ROAS drop > 15% vs same weekday avg
    if (yesterday.roas && yesterday.roas > 0 && weekdayHistory.length >= 2) {
      const avgRoas = avg(weekdayHistory.map((d) => d.roas || 0).filter((v) => v > 0));
      if (avgRoas > 0) {
        const pctChange = ((yesterday.roas - avgRoas) / avgRoas) * 100;
        if (pctChange < -15) {
          results.push({
            id: "roas-drop",
            icon: TrendingDown,
            label: `ROAS ${pctChange.toFixed(0)}% vs média de ${weekdayLabel}s`,
            severity: pctChange < -30 ? "critical" : "warning",
          });
        }
      }
    }

    // 3. Revenue was worst of last 7 days
    const last7 = daysWithData.slice(-7);
    if (last7.length >= 5) {
      const revenues = last7.map((d) => d.revenue).filter((v) => v > 0);
      if (revenues.length >= 5 && yesterday.revenue === Math.min(...revenues) && yesterday.revenue > 0) {
        results.push({
          id: "worst-revenue",
          icon: AlertTriangle,
          label: `Receita de ontem foi a mais baixa dos últimos 7 dias`,
          severity: "warning",
        });
      }
    }

    // 4. Budget overrun projection
    if (plannedSpend && plannedSpend > 0) {
      const projectedSpend = currentDay > 0 ? (mtdSpend / currentDay) * daysInMonth : 0;
      const overrunPct = ((projectedSpend - plannedSpend) / plannedSpend) * 100;
      if (overrunPct > 10) {
        results.push({
          id: "budget-overrun",
          icon: DollarSign,
          label: `Budget projetado ${overrunPct.toFixed(0)}% acima do planejado`,
          severity: overrunPct > 25 ? "critical" : "warning",
        });
      }
    }

    // 5. Weekday context (positive) - revenue above weekday average
    if (yesterday.revenue > 0 && weekdayHistory.length >= 2) {
      const avgRevenue = avg(weekdayHistory.map((d) => d.revenue).filter((v) => v > 0));
      if (avgRevenue > 0) {
        const pctChange = ((yesterday.revenue - avgRevenue) / avgRevenue) * 100;
        if (pctChange > 20) {
          results.push({
            id: "weekday-above",
            icon: Target,
            label: `Receita +${pctChange.toFixed(0)}% vs média de ${weekdayLabel}s (${formatCurrency(avgRevenue)})`,
            severity: "info",
          });
        }
      }
    }

    return results;
  }, [allDays, currentDay, daysInMonth, plannedSpend, mtdSpend]);

  if (anomalies.length === 0) return null;

  const severityClasses = {
    critical: "bg-red-500/10 text-red-400 border-red-500/30",
    warning: "bg-amber-500/10 text-amber-400 border-amber-500/30",
    info: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
  };

  return (
    <div className="flex flex-wrap gap-2">
      {anomalies.map((a) => (
        <div
          key={a.id}
          className={cn(
            "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-colors",
            severityClasses[a.severity]
          )}
        >
          <a.icon className="h-3 w-3 flex-shrink-0" />
          <span>{a.label}</span>
        </div>
      ))}
    </div>
  );
}
