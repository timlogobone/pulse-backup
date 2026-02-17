import React, { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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
  progressPct: number;
}

const leverPrescriptions: Record<Lever, string[]> = {
  trafego: [
    "Revisar CPS por canal e redistribuir budget para o canal com melhor custo/sessão",
    "Verificar se há budget não utilizado — escalar gradualmente (+15-20%/dia)",
    "Checar se orgânico/CRM caiu — pode ser questão de SEO ou frequência de disparos",
  ],
  conversao: [
    "Revisar checkout: tempo de carregamento, erros de pagamento, opções de frete",
    "Testar oferta diferente: cupom de urgência, frete grátis acima de R$ X",
    "Verificar se tracking está correto — conversão baixa pode ser dado quebrado",
  ],
  ticket: [
    "Ativar kits/bundles para aumentar itens por pedido",
    "Revisar cross-sell e upsell no carrinho e pós-compra",
    "Testar frete grátis acima de um valor mínimo mais alto",
  ],
  investimento: [
    "Escalar gradualmente: máximo +20%/dia no canal com melhor ROAS",
    "Priorizar canal com ROAS acima do target antes de diversificar",
    "Verificar se há budget aprovado não utilizado nos últimos 3 dias",
  ],
};

function formatCurrency(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

export function DailyLeverCard({ mtd, planned, currentDay, daysInMonth }: DailyLeverCardProps) {
  const analysis = useMemo((): LeverAnalysis | null => {
    if (!planned || planned.revenue <= 0) return null;

    const proRata = currentDay / daysInMonth;
    const currConv = mtd.conv_rate ?? 0;
    const currTicket = mtd.ticket ?? 0;
    const currSessions = mtd.sessions;
    const currSpend = mtd.spend;

    const idealConv = planned.conv_rate;
    const idealTicket = planned.ticket;
    const idealSessions = planned.sessions * proRata;
    const idealSpend = planned.spend * proRata;

    const levers: LeverAnalysis[] = [];

    if (idealSessions > 0) {
      const gap = ((currSessions - idealSessions) / idealSessions) * 100;
      const sessionDelta = idealSessions - currSessions;
      const impact = sessionDelta * (currConv / 100) * currTicket;
      const progress = Math.min((currSessions / idealSessions) * 100, 100);
      levers.push({
        lever: "trafego", label: "Tráfego", icon: Users,
        gapPct: gap, current: currSessions, ideal: idealSessions,
        unit: "sessões", impactRevenue: impact > 0 ? impact : 0, progressPct: progress,
      });
    }

    if (idealConv > 0 && currConv > 0) {
      const gap = ((currConv - idealConv) / idealConv) * 100;
      const extraOrders = currSessions * ((idealConv - currConv) / 100);
      const impact = extraOrders * currTicket;
      const progress = Math.min((currConv / idealConv) * 100, 100);
      levers.push({
        lever: "conversao", label: "Conversão", icon: MousePointerClick,
        gapPct: gap, current: currConv, ideal: idealConv,
        unit: "%", impactRevenue: impact > 0 ? impact : 0, progressPct: progress,
      });
    }

    if (idealTicket > 0 && currTicket > 0) {
      const gap = ((currTicket - idealTicket) / idealTicket) * 100;
      const impact = mtd.orders_approved * (idealTicket - currTicket);
      const progress = Math.min((currTicket / idealTicket) * 100, 100);
      levers.push({
        lever: "ticket", label: "Ticket Médio", icon: CreditCard,
        gapPct: gap, current: currTicket, ideal: idealTicket,
        unit: "R$", impactRevenue: impact > 0 ? impact : 0, progressPct: progress,
      });
    }

    if (idealSpend > 0) {
      const gap = ((currSpend - idealSpend) / idealSpend) * 100;
      const roas = mtd.roas ?? (mtd.revenue / Math.max(mtd.spend, 1));
      const impact = (idealSpend - currSpend) * roas;
      const progress = Math.min((currSpend / idealSpend) * 100, 100);
      levers.push({
        lever: "investimento", label: "Investimento", icon: ShoppingCart,
        gapPct: gap, current: currSpend, ideal: idealSpend,
        unit: "R$", impactRevenue: impact > 0 ? impact : 0, progressPct: progress,
      });
    }

    const bottlenecks = levers.filter(l => l.gapPct < 0).sort((a, b) => a.gapPct - b.gapPct);
    if (bottlenecks.length === 0) {
      const bestUpside = levers.sort((a, b) => b.impactRevenue - a.impactRevenue);
      return bestUpside[0] || null;
    }
    return bottlenecks[0];
  }, [mtd, planned, currentDay, daysInMonth]);

  if (!analysis) return null;

  const isNegative = analysis.gapPct < 0;
  const Icon = analysis.icon;
  const prescriptions = leverPrescriptions[analysis.lever];

  return (
    <Card className={cn(
      "border border-border/50 bg-card border-l-[3px] transition-colors",
      isNegative ? "border-l-amber-500" : "border-l-emerald-500"
    )}>
      <CardContent className="pt-4 pb-3 px-5">
        <div className="flex items-start gap-3">
          <div className={cn(
            "p-2 rounded-lg shrink-0",
            isNegative ? "bg-amber-500/15" : "bg-emerald-500/15"
          )}>
            <Crosshair className={cn("h-5 w-5", isNegative ? "text-amber-400" : "text-emerald-400")} />
          </div>

          <div className="flex-1 min-w-0 space-y-2">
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

            {/* Progress bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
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
              <Progress
                value={analysis.progressPct}
                className={cn("h-1.5", isNegative ? "[&>div]:bg-amber-500" : "[&>div]:bg-emerald-500")}
              />
            </div>

            {/* Prescriptive actions */}
            <div className="space-y-1 pt-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                O que fazer
              </span>
              <ul className="space-y-0.5">
                {prescriptions.map((p, i) => (
                  <li key={i} className="text-xs text-foreground/80 flex items-start gap-1.5">
                    <span className="text-muted-foreground mt-0.5 shrink-0">→</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>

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
