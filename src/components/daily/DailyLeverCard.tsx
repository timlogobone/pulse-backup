import React, { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Crosshair, MousePointerClick, ShoppingCart, CreditCard, Users } from "lucide-react";
import { cn } from "@/lib/utils";

interface DailyLeverCardProps {
  mtd: {
    revenue: number;
    spend: number;
    orders_approved: number;
    sessions: number;
    conv_rate: number | null;
    ticket: number | null;
    roas: number | null;
    cps: number | null;
  };
  planned: {
    revenue: number;
    spend: number;
    orders: number;
    sessions: number;
    conv_rate: number;
    ticket: number;
    roas: number;
    cps: number;
  } | null;
  currentDay: number;
  daysInMonth: number;
}

type Lever = "trafego" | "conversao" | "ticket" | "investimento";

interface LeverAnalysis {
  lever: Lever;
  label: string;
  icon: React.ElementType;
  gapPct: number;
  current: number;
  ideal: number;
  unit: string;
  impactRevenue: number;
  action: string;
}

function formatCurrency(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

export function DailyLeverCard({ mtd, planned, currentDay, daysInMonth }: DailyLeverCardProps) {
  const analysis = useMemo((): LeverAnalysis | null => {
    if (!planned || planned.revenue <= 0) return null;

    const proRata = currentDay / daysInMonth;
    
    // Current rates
    const currConv = mtd.conv_rate ?? 0;
    const currTicket = mtd.ticket ?? 0;
    const currSessions = mtd.sessions;
    const currSpend = mtd.spend;

    // Ideal targets
    const idealConv = planned.conv_rate;
    const idealTicket = planned.ticket;
    const idealSessions = planned.sessions * proRata;
    const idealSpend = planned.spend * proRata;

    // Calculate gaps (negative = below ideal)
    const levers: LeverAnalysis[] = [];

    // Traffic gap
    if (idealSessions > 0) {
      const gap = ((currSessions - idealSessions) / idealSessions) * 100;
      const sessionDelta = idealSessions - currSessions;
      const impact = sessionDelta * (currConv / 100) * currTicket;
      levers.push({
        lever: "trafego",
        label: "Tráfego",
        icon: Users,
        gapPct: gap,
        current: currSessions,
        ideal: idealSessions,
        unit: "sessões",
        impactRevenue: impact > 0 ? impact : 0,
        action: `Aumentar sessões em ${Math.abs(Math.round(sessionDelta))} para voltar ao pacing ideal`,
      });
    }

    // Conversion gap
    if (idealConv > 0 && currConv > 0) {
      const gap = ((currConv - idealConv) / idealConv) * 100;
      const convDelta = idealConv - currConv;
      // Impact: if conversion goes from current to ideal, extra orders × ticket
      const extraOrders = (currSessions * (convDelta / 100));
      const impact = extraOrders * currTicket;
      levers.push({
        lever: "conversao",
        label: "Conversão",
        icon: MousePointerClick,
        gapPct: gap,
        current: currConv,
        ideal: idealConv,
        unit: "%",
        impactRevenue: impact > 0 ? impact : 0,
        action: `Subir conversão de ${currConv.toFixed(2)}% para ${idealConv.toFixed(2)}%`,
      });
    }

    // Ticket gap
    if (idealTicket > 0 && currTicket > 0) {
      const gap = ((currTicket - idealTicket) / idealTicket) * 100;
      const ticketDelta = idealTicket - currTicket;
      const impact = mtd.orders_approved * ticketDelta;
      levers.push({
        lever: "ticket",
        label: "Ticket Médio",
        icon: CreditCard,
        gapPct: gap,
        current: currTicket,
        ideal: idealTicket,
        unit: "R$",
        impactRevenue: impact > 0 ? impact : 0,
        action: `Elevar ticket em ${formatCurrency(Math.abs(ticketDelta))} via bundles ou upsell`,
      });
    }

    // Investment gap
    if (idealSpend > 0) {
      const gap = ((currSpend - idealSpend) / idealSpend) * 100;
      const spendDelta = idealSpend - currSpend;
      const roas = mtd.roas ?? (mtd.revenue / Math.max(mtd.spend, 1));
      const impact = spendDelta * roas;
      levers.push({
        lever: "investimento",
        label: "Investimento",
        icon: ShoppingCart,
        gapPct: gap,
        current: currSpend,
        ideal: idealSpend,
        unit: "R$",
        impactRevenue: impact > 0 ? impact : 0,
        action: `Aumentar investimento em ${formatCurrency(Math.abs(spendDelta))} mantendo ROAS`,
      });
    }

    // The lever with the biggest NEGATIVE gap is the bottleneck
    const bottlenecks = levers.filter(l => l.gapPct < 0).sort((a, b) => a.gapPct - b.gapPct);
    
    // If everything is above ideal, find the one with most upside
    if (bottlenecks.length === 0) {
      const bestUpside = levers.sort((a, b) => b.impactRevenue - a.impactRevenue);
      return bestUpside[0] || null;
    }

    return bottlenecks[0];
  }, [mtd, planned, currentDay, daysInMonth]);

  if (!analysis) return null;

  const isNegative = analysis.gapPct < 0;
  const Icon = analysis.icon;

  return (
    <Card className={cn(
      "border-2 transition-colors",
      isNegative
        ? "border-amber-500/40 bg-gradient-to-r from-amber-500/5 to-transparent"
        : "border-emerald-500/40 bg-gradient-to-r from-emerald-500/5 to-transparent"
    )}>
      <CardContent className="pt-4 pb-3 px-5">
        <div className="flex items-start gap-3">
          <div className={cn(
            "p-2 rounded-lg shrink-0",
            isNegative ? "bg-amber-500/15" : "bg-emerald-500/15"
          )}>
            <Crosshair className={cn("h-5 w-5", isNegative ? "text-amber-400" : "text-emerald-400")} />
          </div>

          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-foreground">
                Alavanca do Dia: {analysis.label}
              </h3>
              <span className={cn(
                "text-xs font-bold px-1.5 py-0.5 rounded",
                isNegative ? "bg-amber-500/20 text-amber-400" : "bg-emerald-500/20 text-emerald-400"
              )}>
                {analysis.gapPct > 0 ? "+" : ""}{analysis.gapPct.toFixed(0)}% vs ideal
              </span>
            </div>

            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Icon className="h-3 w-3" />
                Atual: <strong className="text-foreground tabular-nums">
                  {analysis.unit === "R$" ? formatCurrency(analysis.current) : 
                   analysis.unit === "%" ? `${analysis.current.toFixed(2)}%` :
                   analysis.current.toLocaleString("pt-BR")}
                </strong>
              </span>
              <span>
                Ideal: <strong className="text-foreground tabular-nums">
                  {analysis.unit === "R$" ? formatCurrency(analysis.ideal) :
                   analysis.unit === "%" ? `${analysis.ideal.toFixed(2)}%` :
                   analysis.ideal.toLocaleString("pt-BR")}
                </strong>
              </span>
            </div>

            <p className="text-sm text-foreground/80">
              {analysis.action}
            </p>

            {analysis.impactRevenue > 0 && (
              <p className="text-xs font-medium text-primary">
                💰 Impacto estimado: +{formatCurrency(analysis.impactRevenue)} no mês
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
