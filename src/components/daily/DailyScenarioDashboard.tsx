import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Target, Activity, Calendar, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface ScenarioData {
  mtd: {
    revenue: number;
    spend: number;
    orders_approved: number;
    sessions: number;
    roas: number | null;
    cps: number | null;
    conv_rate: number | null;
    ticket: number | null;
  };
  planned: {
    revenue: number;
    spend: number;
    orders: number;
    sessions: number;
    ticket: number;
    conv_rate: number;
    cps: number;
  } | null;
  daysInMonth: number;
  currentDay: number;
}

interface DailyScenarioDashboardProps {
  data: ScenarioData;
}

function formatCurrency(value: number, decimals = 0): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

function VarianceIndicator({ actual, planned, invertColors = false }: { actual: number; planned: number; invertColors?: boolean }) {
  if (!planned || planned === 0) return null;
  
  const variance = ((actual - planned) / planned) * 100;
  const isPositive = invertColors ? variance < 0 : variance > 0;
  
  return (
    <div className={cn(
      "flex items-center gap-1 text-xs font-medium",
      isPositive ? "text-emerald-500" : "text-rose-500"
    )}>
      {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      <span>{variance > 0 ? "+" : ""}{formatNumber(variance, 1)}%</span>
    </div>
  );
}

// Type for unit formatting: "currency" | "percent" | "multiplier" | "quantity"
type MetricUnit = "currency" | "percent" | "multiplier" | "quantity";

function formatMetricValue(value: number | null, unit: MetricUnit): string {
  if (value === null) return "-";
  
  switch (unit) {
    case "currency":
      return formatCurrency(value, 2);
    case "percent":
      return `${formatNumber(value, 2)}%`;
    case "multiplier":
      return `${formatNumber(value, 2)}x`;
    case "quantity":
      return formatNumber(value, 0);
    default:
      return formatNumber(value, 0);
  }
}

// Achievement row with special styling for goal achieved (> 100%)
function AchievementRow({ label, value, unit = "percent" }: { 
  label: string; 
  value: number | null; 
  unit?: MetricUnit;
}) {
  const isGoalAchieved = value !== null && value >= 100;
  
  return (
    <div className={cn(
      "flex items-center justify-between py-1.5 border-b border-border/50 last:border-0 rounded-sm transition-colors",
      isGoalAchieved && "bg-emerald-500/10 px-2 -mx-2"
    )}>
      <span className="text-sm text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        {isGoalAchieved && (
          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
        )}
        <span className={cn(
          "tabular-nums text-sm font-medium",
          isGoalAchieved && "text-emerald-500 font-bold"
        )}>
          {formatMetricValue(value, unit)}
        </span>
      </div>
    </div>
  );
}

function MetricRow({ label, value, planned, unit = "quantity", invertColors = false }: { 
  label: string; 
  value: number | null; 
  planned?: number;
  unit?: MetricUnit;
  invertColors?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        <span className="tabular-nums text-sm font-medium">
          {formatMetricValue(value, unit)}
        </span>
        {planned !== undefined && value !== null && (
          <VarianceIndicator actual={value} planned={planned} invertColors={invertColors} />
        )}
      </div>
    </div>
  );
}

export function DailyScenarioDashboard({ data }: DailyScenarioDashboardProps) {
  const { mtd, planned, daysInMonth, currentDay } = data;
  
  // Calculate daily projections to hit target
  const remainingDays = Math.max(1, daysInMonth - currentDay + 1);
  const dailyProjections = planned ? {
    revenue: (planned.revenue - mtd.revenue) / remainingDays,
    spend: planned.spend / daysInMonth,
    orders: planned.orders / daysInMonth,
    sessions: planned.sessions / daysInMonth,
  } : null;

  // Calculate progress percentage
  const progressPct = planned && planned.revenue > 0 
    ? (mtd.revenue / planned.revenue) * 100 
    : 0;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {/* Card 1: Cenário Atual (MTD) */}
      <Card className="glass-card border-blue-500/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Activity className="h-4 w-4 text-blue-500" />
            <span>Cenário Atual (MTD)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          <MetricRow label="Faturamento" value={mtd.revenue} unit="currency" />
          <MetricRow label="Investimento" value={mtd.spend} unit="currency" />
          <MetricRow label="Pedidos" value={mtd.orders_approved} unit="quantity" />
          <MetricRow label="Sessões" value={mtd.sessions} unit="quantity" />
          <div className="pt-2 border-t border-border/50 mt-2">
            <MetricRow label="ROAS" value={mtd.roas} unit="multiplier" />
            <MetricRow label="CPS" value={mtd.cps} unit="currency" />
            <MetricRow label="Tx Conversão" value={mtd.conv_rate} unit="percent" />
            <MetricRow label="Ticket Médio" value={mtd.ticket} unit="currency" />
          </div>
        </CardContent>
      </Card>

      {/* Card 2: Cenário Planejado */}
      <Card className="glass-card border-emerald-500/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Target className="h-4 w-4 text-emerald-500" />
            <span>Cenário Planejado</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {planned ? (
            <>
              <MetricRow 
                label="Meta Faturamento" 
                value={planned.revenue} 
                unit="currency" 
              />
              <AchievementRow 
                label="Atingimento" 
                value={progressPct} 
                unit="percent" 
              />
              <MetricRow 
                label="Investimento Ideal" 
                value={planned.spend} 
                unit="currency" 
                planned={planned.spend}
              />
              <MetricRow 
                label="Pedidos Meta" 
                value={planned.orders} 
                unit="quantity"
              />
              <div className="pt-2 border-t border-border/50 mt-2">
                <MetricRow 
                  label="CPS Ideal" 
                  value={planned.cps} 
                  unit="currency" 
                />
                <MetricRow 
                  label="Tx Conv. Ideal" 
                  value={planned.conv_rate} 
                  unit="percent" 
                />
                <MetricRow 
                  label="Ticket Ideal" 
                  value={planned.ticket} 
                  unit="currency" 
                />
              </div>
            </>
          ) : (
            <div className="text-sm text-muted-foreground py-4 text-center">
              Nenhum planejamento cadastrado para este mês.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Card 3: Projeções Diárias */}
      <Card className="glass-card border-amber-500/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Calendar className="h-4 w-4 text-amber-500" />
            <span>Projeções Diárias</span>
            <span className="text-xs text-muted-foreground ml-auto">
              {currentDay}/{daysInMonth} dias
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {dailyProjections ? (
            <>
              <MetricRow 
                label="Fat. Diário p/ Meta" 
                value={dailyProjections.revenue > 0 ? dailyProjections.revenue : 0} 
                unit="currency" 
              />
              <MetricRow 
                label="Invest. Diário" 
                value={dailyProjections.spend} 
                unit="currency" 
              />
              <MetricRow 
                label="Pedidos/Dia" 
                value={dailyProjections.orders} 
                unit="quantity"
              />
              <MetricRow 
                label="Sessões/Dia" 
                value={dailyProjections.sessions} 
                unit="quantity"
              />
              <div className="pt-2 border-t border-border/50 mt-2">
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-sm text-muted-foreground">Dias Restantes</span>
                  <span className="tabular-nums text-sm font-bold text-amber-500">
                    {remainingDays}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-sm text-muted-foreground">Falta Faturar</span>
                  <span className="tabular-nums text-sm font-bold">
                    {formatCurrency(Math.max(0, (planned?.revenue || 0) - mtd.revenue), 2)}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="text-sm text-muted-foreground py-4 text-center">
              Configure o planejamento para ver projeções.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
