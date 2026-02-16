import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useDailySummary, type DaySummary, type Alert } from "@/hooks/useDailySummary";
import {
  DollarSign, ShoppingCart, Eye, Target, TrendingUp, TrendingDown,
  AlertTriangle, CheckCircle, Flame, ArrowUpRight, ArrowDownRight, Minus,
  Zap, BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";

// ── Formatters ──
const fmtC = (v: number, decimals = 2) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(v);
const fmtN = (v: number) => new Intl.NumberFormat("pt-BR").format(Math.round(v));
const fmtPct = (v: number) => `${v.toFixed(1)}%`;

// ── Delta Badge ──
function DeltaBadge({ current, previous, invert }: { current: number; previous: number; invert?: boolean }) {
  if (previous === 0) return null;
  const pct = ((current - previous) / previous) * 100;
  const isPositive = invert ? pct < 0 : pct > 0;
  const isNegative = invert ? pct > 0 : pct < 0;
  const Icon = isPositive ? ArrowUpRight : isNegative ? ArrowDownRight : Minus;
  return (
    <span className={cn(
      "inline-flex items-center gap-0.5 text-xs font-medium",
      isPositive && "text-success",
      isNegative && "text-destructive",
      !isPositive && !isNegative && "text-muted-foreground",
    )}>
      <Icon className="h-3 w-3" />
      {Math.abs(pct).toFixed(0)}%
    </span>
  );
}

// ── KPI Mini Card ──
function KpiMini({ label, value, icon: Icon, delta, invert, tooltip }: {
  label: string; value: string; icon: React.ElementType;
  delta?: { current: number; previous: number }; invert?: boolean; tooltip?: string;
}) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/30 border border-border/30">
      <div className="p-2 rounded-md bg-primary/10">
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground truncate">{label}</p>
        <p className="text-base font-semibold tabular-nums truncate">{value}</p>
        {delta && <DeltaBadge current={delta.current} previous={delta.previous} invert={invert} />}
      </div>
    </div>
  );
}

// ── Section: KPIs do Dia ──
function TodayKPIs({ today, yesterday }: { today: DaySummary; yesterday: DaySummary }) {
  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Flame className="h-4 w-4 text-chart-5" />
          Hoje vs Ontem
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiMini label="Receita" value={fmtC(today.revenue)} icon={DollarSign}
            delta={{ current: today.revenue, previous: yesterday.revenue }} />
          <KpiMini label="Pedidos" value={fmtN(today.orders)} icon={ShoppingCart}
            delta={{ current: today.orders, previous: yesterday.orders }} />
          <KpiMini label="Sessões" value={fmtN(today.sessions)} icon={Eye}
            delta={{ current: today.sessions, previous: yesterday.sessions }} />
          <KpiMini label="ROAS" value={today.roas ? `${today.roas.toFixed(2)}x` : "—"} icon={Target}
            delta={today.roas && yesterday.roas ? { current: today.roas, previous: yesterday.roas } : undefined} />
          <KpiMini label="Investimento" value={fmtC(today.spend)} icon={TrendingUp}
            delta={{ current: today.spend, previous: yesterday.spend }} invert />
          <KpiMini label="Ticket Médio" value={today.ticket ? fmtC(today.ticket) : "—"} icon={BarChart3}
            delta={today.ticket && yesterday.ticket ? { current: today.ticket, previous: yesterday.ticket } : undefined} />
          <KpiMini label="Conversão" value={today.convRate ? fmtPct(today.convRate) : "—"} icon={Zap}
            delta={today.convRate && yesterday.convRate ? { current: today.convRate, previous: yesterday.convRate } : undefined} />
          <KpiMini label="CPS" value={today.cps ? fmtC(today.cps) : "—"} icon={Target}
            delta={today.cps && yesterday.cps ? { current: today.cps, previous: yesterday.cps } : undefined} invert />
        </div>
      </CardContent>
    </Card>
  );
}

// ── Section: Acumulado MTD ──
function MtdSection({ mtd, daysElapsed, daysInMonth }: { mtd: any; daysElapsed: number; daysInMonth: number }) {
  const pctElapsed = (daysElapsed / daysInMonth) * 100;
  const hasTarget = mtd.targetRevenue > 0;
  
  const metrics = [
    { label: "Receita MTD", value: fmtC(mtd.revenue), pct: mtd.pctRevenue, target: mtd.targetRevenue > 0 ? fmtC(mtd.targetRevenue, 0) : null },
    { label: "Investimento MTD", value: fmtC(mtd.spend), pct: mtd.pctSpend, target: mtd.targetSpend > 0 ? fmtC(mtd.targetSpend, 0) : null },
    { label: "Pedidos MTD", value: fmtN(mtd.orders), pct: mtd.targetOrders > 0 ? (mtd.orders / mtd.targetOrders) * 100 : 0, target: mtd.targetOrders > 0 ? fmtN(mtd.targetOrders) : null },
    { label: "Sessões MTD", value: fmtN(mtd.sessions), pct: mtd.targetSessions > 0 ? (mtd.sessions / mtd.targetSessions) * 100 : 0, target: mtd.targetSessions > 0 ? fmtN(mtd.targetSessions) : null },
  ];

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-chart-1" />
            Acumulado do Mês (MTD)
          </CardTitle>
          <span className="text-xs text-muted-foreground">
            Dia {daysElapsed} de {daysInMonth} ({pctElapsed.toFixed(0)}%)
          </span>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {metrics.map((m) => (
            <div key={m.label} className="space-y-2">
              <p className="text-xs text-muted-foreground">{m.label}</p>
              <p className="text-lg font-semibold tabular-nums">{m.value}</p>
              {m.target && (
                <>
                  <Progress value={Math.min(m.pct, 100)} className="h-1.5" />
                  <p className="text-[10px] text-muted-foreground">
                    {m.pct.toFixed(0)}% da meta ({m.target})
                  </p>
                </>
              )}
            </div>
          ))}
        </div>
        {!hasTarget && (
          <p className="text-xs text-muted-foreground mt-3 italic">
            Configure metas em Planejamento para ver o progresso.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// ── Section: Projeção de Fechamento ──
function ProjectionSection({ mtd, daysElapsed, daysInMonth }: { mtd: any; daysElapsed: number; daysInMonth: number }) {
  const projected = mtd.projectedRevenue;
  const target = mtd.targetRevenue;
  const gap = target > 0 ? projected - target : 0;
  const gapPct = target > 0 ? (gap / target) * 100 : 0;
  const onTrack = gap >= 0;

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-chart-3" />
          Projeção de Fechamento
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Receita Projetada</p>
            <p className="text-2xl font-bold tabular-nums">{fmtC(projected, 0)}</p>
            <p className="text-xs text-muted-foreground">
              Run-rate baseado em {daysElapsed} dias
            </p>
          </div>
          {target > 0 && (
            <>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Meta do Mês</p>
                <p className="text-2xl font-bold tabular-nums">{fmtC(target, 0)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Gap</p>
                <p className={cn(
                  "text-2xl font-bold tabular-nums",
                  onTrack ? "text-success" : "text-destructive"
                )}>
                  {onTrack ? "+" : ""}{fmtC(gap, 0)}
                </p>
                <p className={cn(
                  "text-xs font-medium",
                  onTrack ? "text-success" : "text-destructive"
                )}>
                  {onTrack ? "+" : ""}{gapPct.toFixed(1)}% {onTrack ? "acima" : "abaixo"}
                </p>
              </div>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Section: Alertas ──
function AlertsSection({ alerts }: { alerts: Alert[] }) {
  if (alerts.length === 0) return null;
  
  const iconMap = {
    danger: AlertTriangle,
    warning: AlertTriangle,
    success: CheckCircle,
  };
  const colorMap = {
    danger: "text-destructive bg-destructive/10 border-destructive/20",
    warning: "text-chart-5 bg-chart-5/10 border-chart-5/20",
    success: "text-success bg-success/10 border-success/20",
  };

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
          {alerts.map((alert, i) => {
            const Icon = iconMap[alert.type];
            return (
              <div key={i} className={cn("flex items-start gap-3 p-3 rounded-lg border", colorMap[alert.type])}>
                <Icon className="h-4 w-4 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium">{alert.title}</p>
                  <p className="text-xs opacity-80">{alert.message}</p>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Main Component ──
export function DailySummaryTab() {
  const { data, isLoading } = useDailySummary();

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="bg-card/50"><CardContent className="p-4"><Skeleton className="h-28 w-full" /></CardContent></Card>
        ))}
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-4">
      <TodayKPIs today={data.today} yesterday={data.yesterday} />
      <MtdSection mtd={data.mtd} daysElapsed={data.daysElapsed} daysInMonth={data.daysInMonth} />
      <ProjectionSection mtd={data.mtd} daysElapsed={data.daysElapsed} daysInMonth={data.daysInMonth} />
      <AlertsSection alerts={data.alerts} />
    </div>
  );
}
