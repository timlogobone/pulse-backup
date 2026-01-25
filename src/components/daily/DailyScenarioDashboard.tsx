import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Target, Activity, Calendar, CheckCircle2, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { WeeklyMetricsTooltip } from "./WeeklyMetricsTooltip";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export type RevenueMode = "captured" | "billed";

interface WeeklyMetrics {
  week: number;
  label: string;
  revenue: number;
  spend: number;
  orders: number;
  sessions: number;
  roas: number | null;
  convRate: number | null;
  daysWithData: number;
}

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
    roas: number;
  } | null;
  daysInMonth: number;
  currentDay: number;
  weeklyMetrics?: WeeklyMetrics[];
}

interface DailyScenarioDashboardProps {
  data: ScenarioData;
  revenueMode: RevenueMode;
  onRevenueModeChange: (mode: RevenueMode) => void;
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

// Helper to find best week
function findBestWeek(weeks: WeeklyMetrics[], metric: keyof WeeklyMetrics): WeeklyMetrics | null {
  const validWeeks = weeks.filter((w) => w.daysWithData > 0 && w[metric] !== null);
  if (validWeeks.length === 0) return null;
  return validWeeks.reduce((best, w) => 
    (w[metric] as number) > (best[metric] as number) ? w : best
  );
}

export function DailyScenarioDashboard({ data, revenueMode, onRevenueModeChange }: DailyScenarioDashboardProps) {
  const { mtd, planned, daysInMonth, currentDay, weeklyMetrics = [] } = data;
  
  // Labels based on revenue mode
  const isCaptured = revenueMode === "captured";
  const revenueLabel = isCaptured ? "Meta Captação" : "Meta Faturamento";
  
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

  // Find best performing week
  const bestRevenueWeek = findBestWeek(weeklyMetrics, "revenue");
  const bestRoasWeek = findBestWeek(weeklyMetrics, "roas");

  // Calculate max values for bar visualization
  const maxRevenue = Math.max(...weeklyMetrics.map((w) => w.revenue), 1);

  return (
    <div className="grid gap-4 md:grid-cols-4">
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
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Target className="h-4 w-4 text-emerald-500" />
              <span>Cenário Planejado</span>
            </CardTitle>
            <ToggleGroup 
              type="single" 
              value={revenueMode} 
              onValueChange={(value) => value && onRevenueModeChange(value as RevenueMode)}
              className="h-6"
            >
              <ToggleGroupItem 
                value="captured" 
                className="text-xs h-6 px-2 data-[state=on]:bg-emerald-500/20 data-[state=on]:text-emerald-400"
              >
                Captada
              </ToggleGroupItem>
              <ToggleGroupItem 
                value="billed" 
                className="text-xs h-6 px-2 data-[state=on]:bg-emerald-500/20 data-[state=on]:text-emerald-400"
              >
                Faturada
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        </CardHeader>
        <CardContent className="space-y-1">
          {planned ? (
            <>
              <MetricRow 
                label={revenueLabel} 
                value={planned.revenue} 
                unit="currency" 
              />
              <MetricRow 
                label="ROAS Ideal" 
                value={planned.roas} 
                unit="multiplier" 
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

      {/* Card 4: Comparativo Semanal */}
      <Card className="glass-card border-purple-500/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-purple-500" />
            <span>Comparativo Semanal</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {weeklyMetrics.length > 0 ? (
            <>
              {weeklyMetrics.map((week) => {
                const isBestRevenue = bestRevenueWeek?.week === week.week;
                const isBestRoas = bestRoasWeek?.week === week.week;
                const barWidth = maxRevenue > 0 ? (week.revenue / maxRevenue) * 100 : 0;
                
                return (
                  <WeeklyMetricsTooltip key={week.week} data={week}>
                    <div className="space-y-1 cursor-pointer hover:bg-muted/30 rounded-sm p-1 -m-1 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "text-xs font-bold w-6",
                            isBestRevenue && "text-purple-400"
                          )}>
                            {week.label}
                          </span>
                          {isBestRevenue && (
                            <span className="text-[10px] bg-purple-500/20 text-purple-400 px-1 rounded">
                              TOP
                            </span>
                          )}
                          {isBestRoas && !isBestRevenue && (
                            <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-1 rounded">
                              ROAS
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-xs">
                          <span className="tabular-nums text-muted-foreground">
                            {week.roas !== null ? `${formatNumber(week.roas, 2)}x` : "-"}
                          </span>
                          <span className="tabular-nums font-medium">
                            {formatCurrency(week.revenue, 0)}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 bg-muted/30 rounded-full overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            isBestRevenue ? "bg-purple-500" : "bg-purple-500/40"
                          )}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>
                  </WeeklyMetricsTooltip>
                );
              })}
              <div className="pt-2 border-t border-border/50 mt-2 grid grid-cols-2 gap-2 text-xs">
                <div className="flex flex-col">
                  <span className="text-muted-foreground">Melhor Semana</span>
                  <span className="font-bold text-purple-400">
                    {bestRevenueWeek?.label || "-"}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-muted-foreground">Melhor ROAS</span>
                  <span className="font-bold text-emerald-400">
                    {bestRoasWeek ? `${bestRoasWeek.label} (${formatNumber(bestRoasWeek.roas || 0, 2)}x)` : "-"}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="text-sm text-muted-foreground py-4 text-center">
              Sem dados semanais disponíveis.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
