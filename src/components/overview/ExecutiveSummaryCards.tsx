import React, { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { MonthlyTrendData } from "@/hooks/useMonthlyTrends";
import { TrendingUp, TrendingDown, DollarSign, Target, MousePointerClick, ShoppingCart, BarChart3 } from "lucide-react";

interface ExecutiveSummaryCardsProps {
  data: MonthlyTrendData[];
}

const formatCurrency = (v: number) =>
  `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

const formatDecimal = (v: number) => v.toFixed(2);
const formatPercent = (v: number) => `${v.toFixed(2)}%`;
const formatNumber = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 0 });

interface Highlight {
  label: string;
  value: string;
  detail: string;
  icon: React.ElementType;
  positive: boolean;
}

export function ExecutiveSummaryCards({ data }: ExecutiveSummaryCardsProps) {
  const highlights = useMemo((): Highlight[] => {
    if (!data || data.length < 2) return [];

    // Best/Worst month by revenue
    const bestRevenue = data.reduce((best, d) => d.revenue > best.revenue ? d : best, data[0]);
    const worstRevenue = data.reduce((worst, d) => d.revenue < worst.revenue && d.revenue > 0 ? d : worst, data[0]);

    // Best ROAS
    const bestRoas = data.reduce((best, d) => d.roas > best.roas ? d : best, data[0]);

    // Highest MoM growth
    let maxGrowth = { month: "", pct: -Infinity };
    for (let i = 1; i < data.length; i++) {
      if (data[i - 1].revenue > 0) {
        const pct = ((data[i].revenue - data[i - 1].revenue) / data[i - 1].revenue) * 100;
        if (pct > maxGrowth.pct) maxGrowth = { month: data[i].month, pct };
      }
    }

    // Peak sessions
    const peakSessions = data.reduce((best, d) => d.sessions > best.sessions ? d : best, data[0]);

    // Peak conversion
    const peakConv = data.reduce((best, d) => d.convRate > best.convRate ? d : best, data[0]);

    // Peak ticket
    const peakTicket = data.reduce((best, d) => d.ticket > best.ticket ? d : best, data[0]);

    return [
      {
        label: "Melhor Mês (Receita)",
        value: bestRevenue.month,
        detail: formatCurrency(bestRevenue.revenue),
        icon: DollarSign,
        positive: true,
      },
      {
        label: "Pior Mês (Receita)",
        value: worstRevenue.month,
        detail: formatCurrency(worstRevenue.revenue),
        icon: TrendingDown,
        positive: false,
      },
      {
        label: "Melhor ROAS",
        value: bestRoas.month,
        detail: `${formatDecimal(bestRoas.roas)}x`,
        icon: Target,
        positive: true,
      },
      {
        label: "Maior Crescimento MoM",
        value: maxGrowth.month || "—",
        detail: maxGrowth.pct > -Infinity ? `+${maxGrowth.pct.toFixed(1)}%` : "—",
        icon: TrendingUp,
        positive: true,
      },
      {
        label: "Pico de Sessões",
        value: peakSessions.month,
        detail: formatNumber(peakSessions.sessions),
        icon: MousePointerClick,
        positive: true,
      },
      {
        label: "Pico de Conversão",
        value: peakConv.month,
        detail: formatPercent(peakConv.convRate),
        icon: ShoppingCart,
        positive: true,
      },
      {
        label: "Pico de Ticket",
        value: peakTicket.month,
        detail: formatCurrency(peakTicket.ticket),
        icon: BarChart3,
        positive: true,
      },
    ];
  }, [data]);

  if (highlights.length === 0) return null;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
      {highlights.map((h) => (
        <Card key={h.label} className="bg-card/50">
          <CardContent className="p-3 space-y-1">
            <div className="flex items-center gap-1.5">
              <h.icon className={`h-3.5 w-3.5 ${h.positive ? "text-emerald-500" : "text-red-500"}`} />
              <span className="text-[10px] text-muted-foreground leading-tight truncate">{h.label}</span>
            </div>
            <p className="text-sm font-semibold tabular-nums">{h.value}</p>
            <p className="text-xs text-muted-foreground tabular-nums">{h.detail}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
