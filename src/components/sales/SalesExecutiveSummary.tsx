import React, { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarCheck, TrendingUp, TrendingDown, AlertTriangle, Award, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DailySalesData } from "@/hooks/useSalesAnalysis";
import type { BreakdownItem, WeekdayItem, PaymentApprovalItem } from "@/hooks/useSalesAnalysis";

interface Props {
  dailyData: DailySalesData[];
  byCategory: BreakdownItem[];
  byState: BreakdownItem[];
  byWeekday: WeekdayItem[];
  paymentApproval: PaymentApprovalItem[];
  totalRevenue: number;
  compRevenue: number;
  isLoading: boolean;
}

const fmtC = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 }).format(v);

interface Insight {
  icon: React.ElementType;
  label: string;
  value: string;
  detail?: string;
  color: string;
}

export function SalesExecutiveSummary({ dailyData, byCategory, byState, byWeekday, paymentApproval, totalRevenue, compRevenue, isLoading }: Props) {
  const insights = useMemo<Insight[]>(() => {
    if (!dailyData.length) return [];
    const result: Insight[] = [];

    // Best & worst day
    const sorted = [...dailyData].sort((a, b) => b.revenue - a.revenue);
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    const fmtDate = (d: string) => {
      const parts = d.split("-");
      return `${parts[2]}/${parts[1]}`;
    };
    if (best) result.push({
      icon: TrendingUp, label: "Melhor dia", value: fmtDate(best.date),
      detail: fmtC(best.revenue), color: "text-chart-3"
    });
    if (worst && worst.date !== best?.date) result.push({
      icon: TrendingDown, label: "Pior dia", value: fmtDate(worst.date),
      detail: fmtC(worst.revenue), color: "text-destructive"
    });

    // Top category
    if (byCategory.length > 0) {
      const top = byCategory[0];
      result.push({
        icon: Award, label: "Top categoria", value: top.name,
        detail: `${top.percentage.toFixed(1)}% da receita`, color: "text-chart-1"
      });
    }

    // Top state
    if (byState.length > 0) {
      const top = byState[0];
      result.push({
        icon: MapPin, label: "Top UF", value: top.name,
        detail: `${top.percentage.toFixed(1)}% da receita`, color: "text-chart-2"
      });
    }

    // Main bottleneck: lowest approval rate with significant volume
    const significantPayments = paymentApproval.filter(p => p.createdOrders >= 5);
    if (significantPayments.length > 0) {
      const lowestApproval = [...significantPayments].sort((a, b) => a.approvalRateOrders - b.approvalRateOrders)[0];
      if (lowestApproval.approvalRateOrders < 90) {
        result.push({
          icon: AlertTriangle, label: "Gargalo", value: lowestApproval.paymentMethod,
          detail: `Aprovação ${lowestApproval.approvalRateOrders.toFixed(1)}%`, color: "text-chart-5"
        });
      }
    }

    // Best weekday
    if (byWeekday.length > 0) {
      const bestDay = [...byWeekday].sort((a, b) => b.revenue - a.revenue)[0];
      result.push({
        icon: CalendarCheck, label: "Melhor dia da semana", value: bestDay.weekday,
        detail: fmtC(bestDay.revenue), color: "text-chart-4"
      });
    }

    return result;
  }, [dailyData, byCategory, byState, byWeekday, paymentApproval]);

  if (isLoading) return (
    <Card className="bg-card/50"><CardContent className="p-4"><Skeleton className="h-16 w-full" /></CardContent></Card>
  );

  if (insights.length === 0) return null;

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">Resumo Executivo</CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {insights.map((ins, i) => (
            <div key={i} className="flex items-start gap-2 p-2 rounded-lg bg-muted/30">
              <ins.icon className={cn("h-4 w-4 mt-0.5 shrink-0", ins.color)} />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{ins.label}</p>
                <p className="text-sm font-medium truncate">{ins.value}</p>
                {ins.detail && <p className="text-xs text-muted-foreground tabular-nums">{ins.detail}</p>}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
