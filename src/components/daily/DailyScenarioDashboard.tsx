import React, { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Target, Activity, Calendar, CheckCircle2, BarChart3, Sparkles, Gauge } from "lucide-react";
import { cn } from "@/lib/utils";
import { WeeklyMetricsTooltip } from "./WeeklyMetricsTooltip";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ProgressRing } from "./ProgressRing";
import { calculateProjection, getMethodLabel, type ProjectionResult } from "@/lib/projections";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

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
    sessions_media: number;
    roas: number | null;
    cps: number | null;
    cps_media: number | null;
    conv_rate: number | null;
    ticket: number | null;
  };
  planned: {
    revenue: number;
    spend: number;
    orders: number;
    sessions: number;
    sessions_media: number;
    ticket: number;
    conv_rate: number;
    cps: number;
    cps_media: number;
    roas: number;
  } | null;
  daysInMonth: number;
  currentDay: number;
  weeklyMetrics?: WeeklyMetrics[];
  allDays?: Array<{ date: string; revenue: number }>;
}

interface DailyScenarioDashboardProps {
  data: ScenarioData;
  revenueMode: RevenueMode;
  onRevenueModeChange: (mode: RevenueMode) => void;
}

const MODE_LABELS = {
  captured: { daily: "Captação Diária p/ Meta", remaining: "Falta Captar", target: "Meta Captação" },
  billed: { daily: "Fat. Diário p/ Meta", remaining: "Falta Faturar", target: "Meta Faturamento" },
} as const;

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

function MetricRow({ label, value, planned, unit = "quantity", invertColors = false }: { 
  label: string; 
  value: number | null; 
  planned?: number;
  unit?: MetricUnit;
  invertColors?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-1 border-b border-border/30 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        <span className="tabular-nums text-xs font-medium">
          {formatMetricValue(value, unit)}
        </span>
        {planned !== undefined && value !== null && (
          <VarianceIndicator actual={value} planned={planned} invertColors={invertColors} />
        )}
      </div>
    </div>
  );
}

function findBestWeek(weeks: WeeklyMetrics[], metric: keyof WeeklyMetrics): WeeklyMetrics | null {
  const validWeeks = weeks.filter((w) => w.daysWithData > 0 && w[metric] !== null);
  if (validWeeks.length === 0) return null;
  return validWeeks.reduce((best, w) => 
    (w[metric] as number) > (best[metric] as number) ? w : best
  );
}

// Projection Range Visualization
function ProjectionRange({ projection }: { projection: ProjectionResult }) {
  const range = projection.optimistic - projection.pessimistic;
  const basePosition = range > 0 
    ? ((projection.base - projection.pessimistic) / range) * 100 
    : 50;
  
  const confidencePct = Math.round(projection.confidence * 100);
  
  return (
    <div className="space-y-2 pt-2 border-t border-border/30">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground flex items-center gap-1">
          <Sparkles className="h-3 w-3 text-amber-500" />
          Projeção Estatística
        </span>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="text-muted-foreground cursor-help">
              {getMethodLabel(projection.method)} ({confidencePct}%)
            </span>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs">
            <p className="text-xs">
              <strong>Método:</strong> {getMethodLabel(projection.method)}<br />
              <strong>Confiança:</strong> {confidencePct}% (baseado na variância)<br />
              <strong>Dias com dados:</strong> {projection.daysWithData}
            </p>
          </TooltipContent>
        </Tooltip>
      </div>
      
      {/* Range visualization */}
      <div className="space-y-1">
        <div className="flex justify-between text-[10px] text-muted-foreground">
          <span>Pessimista</span>
          <span className="font-medium text-foreground">Base</span>
          <span>Otimista</span>
        </div>
        <div className="relative h-2 bg-muted/30 rounded-full overflow-hidden">
          {/* Gradient background */}
          <div className="absolute inset-0 bg-gradient-to-r from-rose-500/40 via-amber-500/40 to-emerald-500/40" />
          {/* Base marker */}
          <div 
            className="absolute top-0 bottom-0 w-1 bg-foreground rounded-full shadow-sm"
            style={{ left: `calc(${basePosition}% - 2px)` }}
          />
        </div>
        <div className="flex justify-between text-xs tabular-nums font-medium">
          <span className="text-rose-400">{formatCurrency(projection.pessimistic, 0)}</span>
          <span className="text-amber-400">{formatCurrency(projection.base, 0)}</span>
          <span className="text-emerald-400">{formatCurrency(projection.optimistic, 0)}</span>
        </div>
      </div>
    </div>
  );
}

export function DailyScenarioDashboard({ data, revenueMode, onRevenueModeChange }: DailyScenarioDashboardProps) {
  const { mtd, planned, daysInMonth, currentDay, weeklyMetrics = [], allDays = [] } = data;
  const labels = MODE_LABELS[revenueMode];
  
  // Calculate pro-rata values
  const proRataFactor = currentDay / daysInMonth;
  const proRataSpend = planned ? planned.spend * proRataFactor : 0;
  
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

  // Calculate statistical projection
  const projection = useMemo(() => {
    return calculateProjection(allDays, currentDay, daysInMonth);
  }, [allDays, currentDay, daysInMonth]);

  // Find best performing week
  const bestRevenueWeek = findBestWeek(weeklyMetrics, "revenue");
  const bestRoasWeek = findBestWeek(weeklyMetrics, "roas");
  const maxRevenue = Math.max(...weeklyMetrics.map((w) => w.revenue), 1);

  return (
    <div className="grid gap-4 md:grid-cols-4">
      {/* Card 1: Cenário Atual (MTD) */}
      <Card className="glass-card border-blue-500/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Activity className="h-4 w-4 text-blue-500" />
            <span>Cenário Atual</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-0">
          <MetricRow label="Faturamento" value={mtd.revenue} unit="currency" />
          <MetricRow label="Investimento" value={mtd.spend} unit="currency" />
          <MetricRow label="Pedidos Aprovados" value={mtd.orders_approved} unit="quantity" />
          <MetricRow label="Sessões" value={mtd.sessions} unit="quantity" />
          <MetricRow label="Sessões Mídia" value={mtd.sessions_media} unit="quantity" />
          <div className="pt-1 border-t border-border/50 mt-1">
            <MetricRow label="CPS" value={mtd.cps} unit="currency" />
            <MetricRow label="CPS Mídia" value={mtd.cps_media} unit="currency" />
            <MetricRow label="ROAS" value={mtd.roas} unit="multiplier" />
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
                className="text-[10px] h-5 px-1.5 data-[state=on]:bg-emerald-500/20 data-[state=on]:text-emerald-400"
              >
                Captada
              </ToggleGroupItem>
              <ToggleGroupItem 
                value="billed" 
                className="text-[10px] h-5 px-1.5 data-[state=on]:bg-emerald-500/20 data-[state=on]:text-emerald-400"
              >
                Faturada
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        </CardHeader>
        <CardContent className="space-y-0">
          {planned ? (
            <>
              {/* Meta with Progress Ring */}
              <div className="flex items-center justify-between py-1 border-b border-border/30">
                <span className="text-xs text-muted-foreground">{labels.target}</span>
                <div className="flex items-center gap-2">
                  <span className="tabular-nums text-xs font-medium">
                    {formatCurrency(planned.revenue, 0)}
                  </span>
                  <ProgressRing value={mtd.revenue} max={planned.revenue} size={32} strokeWidth={3} />
                </div>
              </div>
              
              {/* Investimento Ideal with pro-rata comparison */}
              <div className="flex items-center justify-between py-1 border-b border-border/30">
                <span className="text-xs text-muted-foreground">Investimento Ideal</span>
                <div className="flex items-center gap-2">
                  <span className="tabular-nums text-xs font-medium">
                    {formatCurrency(planned.spend, 0)}
                  </span>
                  <VarianceIndicator actual={mtd.spend} planned={proRataSpend} invertColors />
                </div>
              </div>
              
              <MetricRow label="Pedidos Meta" value={planned.orders} unit="quantity" />
              <MetricRow label="Sessões" value={planned.sessions} unit="quantity" />
              <MetricRow label="Sessões Mídia" value={planned.sessions_media} unit="quantity" />
              <div className="pt-1 border-t border-border/50 mt-1">
                <MetricRow label="CPS Ideal" value={planned.cps} unit="currency" />
                <MetricRow label="CPS Mídia Ideal" value={planned.cps_media} unit="currency" />
                <MetricRow label="ROAS Ideal" value={planned.roas} unit="multiplier" />
                <MetricRow label="Tx Conv. Ideal" value={planned.conv_rate} unit="percent" />
                <MetricRow label="Ticket Ideal" value={planned.ticket} unit="currency" />
              </div>
            </>
          ) : (
            <div className="text-xs text-muted-foreground py-4 text-center">
              Nenhum planejamento cadastrado para este mês.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Card 3: Projeções + Pacing Score */}
      <Card className="glass-card border-amber-500/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Calendar className="h-4 w-4 text-amber-500" />
            <span>Projeções & Pacing</span>
            <span className="text-[10px] text-muted-foreground ml-auto">
              {currentDay}/{daysInMonth} dias
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-0">
          {dailyProjections ? (
            <>
              {/* Pacing Score */}
              {planned && planned.revenue > 0 && (() => {
                const proRataTarget = (planned.revenue * currentDay) / daysInMonth;
                const pacingRatio = proRataTarget > 0 ? (mtd.revenue / proRataTarget) : 0;
                const pacingScore = Math.min(100, Math.round(pacingRatio * 100));
                const scoreColor = pacingScore >= 90 ? "text-emerald-400" : pacingScore >= 70 ? "text-amber-400" : "text-red-400";
                const scoreBg = pacingScore >= 90 ? "bg-emerald-500/10" : pacingScore >= 70 ? "bg-amber-500/10" : "bg-red-500/10";
                const scoreLabel = pacingScore >= 90 ? "Saudável" : pacingScore >= 70 ? "Atenção" : "Risco";
                
                // Probability calculation using normal distribution approximation
                const avgDaily = projection.daysWithData > 0 ? projection.mtd / projection.daysWithData : 0;
                const needed = planned.revenue - mtd.revenue;
                const daysLeft = daysInMonth - currentDay;
                const neededDaily = daysLeft > 0 ? needed / daysLeft : 0;
                let probability = 0;
                if (avgDaily > 0 && projection.stdDev > 0 && daysLeft > 0) {
                  const zScore = (neededDaily - avgDaily) / (projection.stdDev / Math.sqrt(daysLeft));
                  // Simplified CDF approximation
                  const t = 1 / (1 + 0.2316419 * Math.abs(zScore));
                  const d = 0.3989423 * Math.exp(-zScore * zScore / 2);
                  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
                  probability = zScore > 0 ? p : (1 - p);
                } else if (avgDaily > 0 && neededDaily <= avgDaily) {
                  probability = 0.7;
                }
                const probPct = Math.min(99, Math.max(1, Math.round(probability * 100)));

                return (
                  <div className={cn("rounded-lg p-3 mb-2 -mx-1", scoreBg)}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1.5">
                        <Gauge className={cn("h-4 w-4", scoreColor)} />
                        <span className="text-xs font-semibold">Pacing Score</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={cn("text-lg font-black tabular-nums", scoreColor)}>
                          {pacingScore}
                        </span>
                        <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded", scoreColor, scoreBg)}>
                          {scoreLabel}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                      <span>Probabilidade de bater meta</span>
                      <span className={cn("font-bold", scoreColor)}>{probPct}%</span>
                    </div>
                  </div>
                );
              })()}

              <MetricRow 
                label={labels.daily} 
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
              <div className="flex items-center justify-between py-1 border-b border-border/30">
                <span className="text-xs text-muted-foreground">Dias Restantes</span>
                <span className="tabular-nums text-xs font-bold text-amber-500">
                  {remainingDays}
                </span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-border/30">
                <span className="text-xs text-muted-foreground">{labels.remaining}</span>
                <span className="tabular-nums text-xs font-bold">
                  {formatCurrency(Math.max(0, (planned?.revenue || 0) - mtd.revenue), 0)}
                </span>
              </div>
              
              {/* Statistical Projection */}
              {projection.daysWithData >= 3 && (
                <ProjectionRange projection={projection} />
              )}
            </>
          ) : (
            <div className="text-xs text-muted-foreground py-4 text-center">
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
            <div className="text-xs text-muted-foreground py-4 text-center">
              Sem dados semanais disponíveis.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
