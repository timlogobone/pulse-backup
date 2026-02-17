import React, { useState, useCallback, useMemo } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { VariationBadge } from "@/components/shared/VariationBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import {
  Truck, Gift, DollarSign, TrendingUp, MapPin, BarChart3, Calendar,
  Brain, Sparkles, ChevronDown, ChevronUp, AlertTriangle, Zap, Target,
  ArrowUpRight, ArrowDownRight, Activity, ShieldCheck, Info, Layers,
} from "lucide-react";
import {
  useShippingAnalysis, FreeShippingSimulation, ShippingOpportunity,
  ShippingMetrics, ShippingByState, ShippingDailyPoint,
} from "@/hooks/useShippingAnalysis";
import { useApp } from "@/contexts/AppContext";
import { supabase } from "@/integrations/supabase/client";
import { startOfMonth, endOfMonth, subMonths, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
  ResponsiveContainer, Cell, LineChart, Line, ScatterChart, Scatter, ZAxis,
  ComposedChart, Area, Legend,
} from "recharts";
import ReactMarkdown from "react-markdown";

type PeriodOption = "currentMonth" | "lastMonth" | "last3Months";

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}
function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR").format(value);
}

function getPeriodDates(period: PeriodOption): { start: Date; end: Date } {
  const now = new Date();
  switch (period) {
    case "currentMonth": return { start: startOfMonth(now), end: now };
    case "lastMonth": { const lm = subMonths(now, 1); return { start: startOfMonth(lm), end: endOfMonth(lm) }; }
    case "last3Months": return { start: startOfMonth(subMonths(now, 2)), end: now };
    default: return { start: startOfMonth(now), end: now };
  }
}
function getPeriodLabel(period: PeriodOption, start: Date): string {
  if (period === "last3Months") return "Últimos 3 meses";
  return format(start, "MMMM yyyy", { locale: ptBR });
}

// ===== HEALTH SCORE GAUGE =====
function HealthScoreGauge({ score }: { score: number }) {
  const color = score >= 80 ? "text-emerald-500" : score >= 60 ? "text-amber-500" : "text-destructive";
  const bgColor = score >= 80 ? "bg-emerald-500" : score >= 60 ? "bg-amber-500" : "bg-destructive";
  const label = score >= 80 ? "Saudável" : score >= 60 ? "Atenção" : "Crítico";
  const circumference = 2 * Math.PI * 40;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <Card className="bg-card/50">
      <CardContent className="p-6 flex items-center gap-6">
        <div className="relative w-28 h-28 shrink-0">
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
            <circle cx="50" cy="50" r="40" fill="none" stroke="hsl(var(--muted))" strokeWidth="8" />
            <circle
              cx="50" cy="50" r="40" fill="none"
              stroke="currentColor"
              strokeWidth="8" strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className={`${color} transition-all duration-1000`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-2xl font-bold tabular-nums ${color}`}>{score}</span>
            <span className="text-[10px] text-muted-foreground">/100</span>
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className={`h-4 w-4 ${color}`} />
            <span className="text-sm font-semibold">Saúde Logística</span>
            <Badge variant="outline" className={`text-[10px] ${color}`}>{label}</Badge>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Score baseado no ratio frete/receita, penetração de frete grátis, uplift de ticket e margens por UF.
          </p>
          <div className="flex gap-3">
            {[
              { label: "Ratio", ok: true, threshold: "< 10%" },
              { label: "Free %", ok: true, threshold: "30-60%" },
              { label: "Margens", ok: true, threshold: "> 70%" },
            ].map((item) => (
              <TooltipProvider key={item.label}>
                <Tooltip>
                  <TooltipTrigger>
                    <span className="text-[10px] text-muted-foreground border rounded px-1.5 py-0.5">{item.label}</span>
                  </TooltipTrigger>
                  <TooltipContent className="text-xs">Ideal: {item.threshold}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ===== KPI CARD WITH MOM =====
function ShippingKPI({ label, value, display, icon: Icon, color, sub, prev, invertColor = false, isLoading }: {
  label: string; value?: number; display?: string; icon: any; color: string; sub: string;
  prev?: number; invertColor?: boolean; isLoading: boolean;
}) {
  return (
    <Card className="bg-card/50">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-1">
          <Icon className={`h-4 w-4 ${color}`} />
          <span className="text-xs text-muted-foreground">{label}</span>
        </div>
        {isLoading ? <Skeleton className="h-7 w-20" /> : (
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold tabular-nums">{display || formatCurrency(value || 0)}</span>
            {prev !== undefined && prev !== null && (value !== undefined || display) && (
              <VariationBadge
                current={value ?? parseFloat(String(display).replace(/[^\d.,]/g, "").replace(",", "."))}
                previous={prev}
                invertColor={invertColor}
                tooltipLabel="vs. período anterior"
              />
            )}
          </div>
        )}
        <p className="text-[10px] text-muted-foreground">{sub}</p>
      </CardContent>
    </Card>
  );
}

// ===== DAILY TREND CHART =====
function DailyTrendChart({ dailySeries }: { dailySeries: ShippingDailyPoint[] }) {
  const chartData = dailySeries.map((d) => ({
    ...d,
    dayLabel: format(new Date(d.day), "dd/MM"),
    freePct: d.orders > 0 ? ((d.freeCount / d.orders) * 100) : 0,
  }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <ComposedChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="dayLabel" tick={{ fontSize: 10 }} />
        <YAxis yAxisId="left" tick={{ fontSize: 10 }} tickFormatter={(v) => `R$${v}`} />
        <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} tickFormatter={(v) => `${v}%`} />
        <RechartsTooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const d = payload[0].payload;
            return (
              <div className="bg-popover border rounded-lg p-2 shadow-lg text-xs space-y-1">
                <p className="font-medium">{d.dayLabel}</p>
                <p>Frete médio: {formatCurrency(d.avgShippingPaid)}</p>
                <p>Ratio: {d.shippingRatio}%</p>
                <p>{d.orders} pedidos ({d.freeCount} grátis)</p>
              </div>
            );
          }}
        />
        <Area yAxisId="right" type="monotone" dataKey="shippingRatio" fill="hsl(var(--primary) / 0.1)" stroke="hsl(var(--primary))" strokeWidth={2} name="Frete/Receita %" />
        <Line yAxisId="left" type="monotone" dataKey="avgShippingPaid" stroke="hsl(var(--destructive))" strokeWidth={2} dot={false} name="Frete Médio" />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

// ===== SCATTER: TICKET VS SHIPPING BY STATE =====
function StateScatterChart({ byState }: { byState: ShippingByState[] }) {
  const data = byState.filter((s) => s.orders >= 3).map((s) => ({
    ...s,
    size: Math.max(s.orders, 5),
  }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <ScatterChart>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis type="number" dataKey="avgTicket" name="Ticket Médio" tick={{ fontSize: 10 }} tickFormatter={(v) => `R$${v}`} />
        <YAxis type="number" dataKey="avgShipping" name="Frete Médio" tick={{ fontSize: 10 }} tickFormatter={(v) => `R$${v}`} />
        <ZAxis type="number" dataKey="size" range={[40, 400]} />
        <RechartsTooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const d = payload[0].payload;
            return (
              <div className="bg-popover border rounded-lg p-2 shadow-lg text-xs space-y-1">
                <p className="font-semibold">{d.state}</p>
                <p>Ticket: {formatCurrency(d.avgTicket)}</p>
                <p>Frete: {formatCurrency(d.avgShipping)}</p>
                <p>{d.orders} pedidos • Margem {d.profitMarginPct.toFixed(0)}%</p>
              </div>
            );
          }}
        />
        <Scatter data={data} fill="hsl(var(--primary))">
          {data.map((entry, i) => (
            <Cell
              key={i}
              fill={entry.profitMarginPct >= 80 ? "hsl(142, 71%, 45%)" : entry.profitMarginPct >= 70 ? "hsl(var(--primary))" : "hsl(var(--destructive))"}
            />
          ))}
        </Scatter>
      </ScatterChart>
    </ResponsiveContainer>
  );
}

// ===== COST COMPOSITION STACKED BAR =====
function CostCompositionChart({ byState }: { byState: ShippingByState[] }) {
  const data = byState.slice(0, 12).map((s) => ({
    state: s.state,
    receita: s.revenue,
    frete: s.totalShipping,
    desconto: s.totalDiscount || 0,
    liquido: s.netRevenue,
  }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} layout="vertical">
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
        <YAxis dataKey="state" type="category" width={35} tick={{ fontSize: 11 }} />
        <RechartsTooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const d = payload[0].payload;
            return (
              <div className="bg-popover border rounded-lg p-2 shadow-lg text-xs space-y-1">
                <p className="font-semibold">{d.state}</p>
                <p className="text-emerald-500">Líquido: {formatCurrency(d.liquido)}</p>
                <p className="text-blue-500">Frete: {formatCurrency(d.frete)}</p>
                <p className="text-amber-500">Desconto: {formatCurrency(d.desconto)}</p>
              </div>
            );
          }}
        />
        <Bar dataKey="liquido" stackId="a" fill="hsl(142, 71%, 45%)" name="Líquido" radius={[0, 0, 0, 0]} />
        <Bar dataKey="frete" stackId="a" fill="hsl(217, 91%, 60%)" name="Frete" />
        <Bar dataKey="desconto" stackId="a" fill="hsl(38, 92%, 50%)" name="Desconto" radius={[0, 4, 4, 0]} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// ===== BREAKEVEN LINE CHART IN SIMULATOR =====
function BreakevenChart({ simulation }: { simulation: FreeShippingSimulation[] }) {
  const data = simulation.map((s) => ({
    threshold: `R$${s.threshold}`,
    custo: s.additionalFreeCost,
    upsell: s.potentialUpsell,
    net: s.netImpact,
  }));

  return (
    <ResponsiveContainer width="100%" height={180}>
      <ComposedChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="threshold" tick={{ fontSize: 10 }} />
        <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `R$${v}`} />
        <RechartsTooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const d = payload[0].payload;
            return (
              <div className="bg-popover border rounded-lg p-2 shadow-lg text-xs space-y-1">
                <p className="font-semibold">{d.threshold}</p>
                <p className="text-destructive">Custo: {formatCurrency(d.custo)}</p>
                <p className="text-emerald-500">Upsell: {formatCurrency(d.upsell)}</p>
                <p className={d.net >= 0 ? "text-emerald-500 font-medium" : "text-destructive font-medium"}>
                  Líquido: {formatCurrency(d.net)}
                </p>
              </div>
            );
          }}
        />
        <Bar dataKey="custo" fill="hsl(var(--destructive) / 0.3)" name="Custo" />
        <Bar dataKey="upsell" fill="hsl(142, 71%, 45%, 0.3)" name="Upsell" />
        <Line type="monotone" dataKey="net" stroke="hsl(var(--primary))" strokeWidth={2} dot name="Impacto Líquido" />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

// ===== OPPORTUNITY CARD =====
function OpportunityCard({ opp }: { opp: ShippingOpportunity }) {
  const iconMap = { scale: Zap, optimize: Target, alert: AlertTriangle };
  const colorMap = { alto: "text-destructive", médio: "text-orange-500", baixo: "text-muted-foreground" };
  const badgeMap = { alto: "destructive" as const, médio: "secondary" as const, baixo: "outline" as const };
  const Icon = iconMap[opp.type];

  return (
    <div className="flex items-start gap-3 p-3 rounded-lg border bg-card/50">
      <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${colorMap[opp.impact]}`} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-sm font-medium leading-tight">{opp.title}</span>
          <Badge variant={badgeMap[opp.impact]} className="text-[10px] shrink-0">{opp.impact}</Badge>
        </div>
        <p className="text-xs text-muted-foreground">{opp.description}</p>
      </div>
      <span className="text-sm font-bold tabular-nums shrink-0">{opp.metric}</span>
    </div>
  );
}

// ===== PROFITABILITY HEATMAP =====
function ProfitabilityHeatmap({ byState }: { byState: ShippingByState[] }) {
  const sorted = [...byState].sort((a, b) => b.revenue - a.revenue).slice(0, 15);
  const maxRevenue = Math.max(...sorted.map((s) => s.revenue), 1);

  return (
    <div className="space-y-2">
      {sorted.map((s) => {
        const barWidth = (s.revenue / maxRevenue) * 100;
        const marginColor =
          s.profitMarginPct >= 85 ? "bg-emerald-500" :
          s.profitMarginPct >= 75 ? "bg-primary" :
          s.profitMarginPct >= 65 ? "bg-orange-500" : "bg-destructive";

        return (
          <div key={s.state} className="flex items-center gap-3">
            <span className="text-xs font-medium w-8 shrink-0">{s.state}</span>
            <div className="flex-1 relative h-6 bg-muted rounded overflow-hidden">
              <div className={`h-full ${marginColor} transition-all duration-500 rounded`} style={{ width: `${barWidth}%` }} />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs tabular-nums w-16 text-right">{formatCurrency(s.avgShipping)}</span>
              <span className={`text-xs tabular-nums w-12 text-right font-medium ${
                s.profitMarginPct >= 80 ? "text-emerald-500" : s.profitMarginPct >= 70 ? "" : "text-destructive"
              }`}>{s.profitMarginPct.toFixed(0)}%</span>
            </div>
          </div>
        );
      })}
      <div className="flex items-center gap-4 pt-2 border-t">
        <span className="text-[10px] text-muted-foreground">Margem:</span>
        {[
          { color: "bg-emerald-500", label: "≥85%" },
          { color: "bg-primary", label: "75-85%" },
          { color: "bg-orange-500", label: "65-75%" },
          { color: "bg-destructive", label: "<65%" },
        ].map((l) => (
          <span key={l.label} className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <div className={`w-2 h-2 rounded-full ${l.color}`} />
            {l.label}
          </span>
        ))}
      </div>
    </div>
  );
}

// ===== FREE SHIPPING SIMULATOR =====
function FreeShippingSimulator({ simulation, currentFreePct }: { simulation: FreeShippingSimulation[]; currentFreePct: number }) {
  const [selectedIdx, setSelectedIdx] = useState(2);
  const selected = simulation[selectedIdx];
  if (!selected) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">Threshold de Frete Grátis</span>
        <span className="text-lg font-bold">R$ {selected.threshold}</span>
      </div>
      <Slider value={[selectedIdx]} onValueChange={([v]) => setSelectedIdx(v)} min={0} max={simulation.length - 1} step={1} />
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>R$ {simulation[0]?.threshold}</span>
        <span>R$ {simulation[simulation.length - 1]?.threshold}</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="p-3 rounded-lg bg-muted/50">
          <span className="text-xs text-muted-foreground">% Frete grátis</span>
          <div className="text-lg font-bold tabular-nums">{selected.newFreePct.toFixed(0)}%</div>
          <span className="text-[10px] text-muted-foreground">era {currentFreePct.toFixed(0)}% → +{(selected.newFreePct - currentFreePct).toFixed(0)}pp</span>
        </div>
        <div className="p-3 rounded-lg bg-muted/50">
          <span className="text-xs text-muted-foreground">Custo de absorção</span>
          <div className="text-lg font-bold tabular-nums text-destructive">{formatCurrency(selected.additionalFreeCost)}</div>
          <span className="text-[10px] text-muted-foreground">{selected.newFreeOrders} pedidos</span>
        </div>
        <div className="p-3 rounded-lg bg-muted/50">
          <span className="text-xs text-muted-foreground">Upsell estimado</span>
          <div className="text-lg font-bold tabular-nums text-emerald-500">{formatCurrency(selected.potentialUpsell)}</div>
          <span className="text-[10px] text-muted-foreground">via aumento de ticket</span>
        </div>
        <div className={`p-3 rounded-lg ${selected.netImpact >= 0 ? "bg-emerald-500/10 border border-emerald-500/30" : "bg-destructive/10 border border-destructive/30"}`}>
          <span className="text-xs text-muted-foreground">Impacto líquido</span>
          <div className={`text-lg font-bold tabular-nums flex items-center gap-1 ${selected.netImpact >= 0 ? "text-emerald-500" : "text-destructive"}`}>
            {selected.netImpact >= 0 ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
            {formatCurrency(Math.abs(selected.netImpact))}
          </div>
          <span className="text-[10px] text-muted-foreground">{selected.netImpact >= 0 ? "ganho por período" : "custo por período"}</span>
        </div>
      </div>

      {/* Breakeven chart */}
      <div className="pt-2 border-t">
        <p className="text-xs font-medium text-muted-foreground mb-2">Curva de Breakeven por Threshold</p>
        <BreakevenChart simulation={simulation} />
      </div>
    </div>
  );
}

// ===== AI COGNITIVE CARD =====
function ShippingCognitiveCard({ metrics, byState, distribution, ticketRanges, simulation, opportunities, period }: any) {
  const { currentAccount } = useApp();
  const [insights, setInsights] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);

  const generate = useCallback(async () => {
    if (!metrics || !currentAccount) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-shipping-insights", {
        body: {
          context: { account: currentAccount.name, period },
          metrics, byState: byState.slice(0, 15), distribution, ticketRanges, simulation, opportunities,
        },
      });
      if (error) throw error;
      setInsights(data.insights);
    } catch (err) {
      console.error("Error generating shipping insights:", err);
    } finally {
      setIsLoading(false);
    }
  }, [metrics, byState, distribution, ticketRanges, simulation, opportunities, currentAccount, period]);

  return (
    <Card className="border-primary/20 bg-gradient-to-br from-card to-primary/5">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Brain className="h-4 w-4 text-primary" />
            Análise Cognitiva de Frete
          </CardTitle>
          <div className="flex items-center gap-2">
            {insights && (
              <Button variant="ghost" size="sm" onClick={() => setIsExpanded(!isExpanded)}>
                {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </Button>
            )}
            <Button size="sm" onClick={generate} disabled={isLoading || !metrics} className="gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              {insights ? "Regenerar" : "Gerar Análise"}
            </Button>
          </div>
        </div>
      </CardHeader>
      {(isLoading || (insights && isExpanded)) && (
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-4 w-2/3" />
            </div>
          ) : (
            <div className="prose prose-sm dark:prose-invert max-w-none prose-headings:text-sm prose-headings:font-semibold prose-p:text-xs prose-li:text-xs prose-p:leading-relaxed prose-li:leading-relaxed">
              <ReactMarkdown>{insights || ""}</ReactMarkdown>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}

// ===== MAIN PAGE =====
export default function ShippingPage() {
  const [period, setPeriod] = useState<PeriodOption>("currentMonth");
  const { start, end } = getPeriodDates(period);
  const { data, isLoading } = useShippingAnalysis(start, end);

  const metrics = data?.metrics;
  const prevMetrics = data?.prevMetrics;
  const byState = data?.byState || [];
  const distribution = data?.distribution || [];
  const ticketRanges = data?.ticketRanges || [];
  const simulation = data?.simulation || [];
  const opportunities = data?.opportunities || [];
  const dailySeries = data?.dailySeries || [];
  const healthScore = data?.healthScore || 0;

  const periodLabel = getPeriodLabel(period, start);
  const hasData = metrics && metrics.totalOrders > 0;

  return (
    <AppLayout>
      <div className="flex items-center justify-between mb-6">
        <PageHeader title="Análise de Frete" description="Custos, rentabilidade por UF, simulador e oportunidades" />
        <Select value={period} onValueChange={(v) => setPeriod(v as PeriodOption)}>
          <SelectTrigger className="w-[180px]">
            <Calendar className="h-4 w-4 mr-2" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="currentMonth">Mês Atual</SelectItem>
            <SelectItem value="lastMonth">Mês Anterior</SelectItem>
            <SelectItem value="last3Months">Últimos 3 Meses</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {!hasData && !isLoading ? (
        <Card className="p-12 text-center">
          <div className="flex justify-center mb-4">
            <div className="p-4 rounded-full bg-primary/10">
              <Truck className="h-12 w-12 text-primary" />
            </div>
          </div>
          <h2 className="text-xl font-semibold mb-2">Sem Dados de Frete</h2>
          <p className="text-muted-foreground max-w-md mx-auto">Não há pedidos pagos no período selecionado.</p>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Health Score + KPI Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-4">
            {isLoading ? <Skeleton className="h-[140px]" /> : <HealthScoreGauge score={healthScore} />}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <ShippingKPI label="Frete Médio" value={metrics?.avgShippingPaid} icon={DollarSign} color="text-emerald-500" sub="pedidos com frete" prev={prevMetrics?.avgShippingPaid} invertColor isLoading={isLoading} />
              <ShippingKPI label="% Frete Grátis" display={`${(metrics?.freeShippingPct || 0).toFixed(1)}%`} value={metrics?.freeShippingPct} icon={Gift} color="text-purple-500" sub={`${formatNumber(metrics?.freeShippingCount || 0)} pedidos`} prev={prevMetrics?.freeShippingPct} isLoading={isLoading} />
              <ShippingKPI label="Frete / Receita" display={`${(metrics?.shippingRevenueRatio || 0).toFixed(1)}%`} value={metrics?.shippingRevenueRatio} icon={BarChart3} color="text-blue-500" sub="participação" prev={prevMetrics?.shippingRevenueRatio} invertColor isLoading={isLoading} />
              <ShippingKPI label="Total Frete" value={metrics?.totalShipping} icon={Truck} color="text-orange-500" sub={periodLabel} prev={prevMetrics?.totalShipping} invertColor isLoading={isLoading} />
              <ShippingKPI label="Ticket c/ Frete" value={metrics?.avgTicketWithPaidShipping} icon={TrendingUp} color="text-emerald-500" sub="frete pago" prev={prevMetrics?.avgTicketWithPaidShipping} isLoading={isLoading} />
              <ShippingKPI label="Ticket s/ Frete" value={metrics?.avgTicketWithFreeShipping} icon={Gift} color="text-purple-500" sub="frete grátis" prev={prevMetrics?.avgTicketWithFreeShipping} isLoading={isLoading} />
            </div>
          </div>

          {/* Opportunities */}
          {opportunities.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium flex items-center gap-2">
                <Zap className="h-4 w-4 text-primary" />
                Oportunidades Detectadas
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {opportunities.map((opp, i) => <OpportunityCard key={i} opp={opp} />)}
              </div>
            </div>
          )}

          {/* Daily Trend + Scatter */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" />
                  Evolução Diária do Frete
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? <Skeleton className="h-[280px]" /> : dailySeries.length > 0 ? (
                  <DailyTrendChart dailySeries={dailySeries} />
                ) : <p className="text-sm text-muted-foreground">Sem dados diários</p>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-blue-500" />
                  Ticket vs Frete por UF
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger><Info className="h-3.5 w-3.5 text-muted-foreground" /></TooltipTrigger>
                      <TooltipContent className="text-xs max-w-[200px]">Tamanho = volume de pedidos. Cor = margem (verde ≥80%, vermelho &lt;70%)</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? <Skeleton className="h-[280px]" /> : byState.length > 0 ? (
                  <StateScatterChart byState={byState} />
                ) : <p className="text-sm text-muted-foreground">Sem dados</p>}
              </CardContent>
            </Card>
          </div>

          {/* Simulator + Profitability */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Gift className="h-4 w-4 text-purple-500" />
                  Simulador de Frete Grátis
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? <Skeleton className="h-[400px]" /> : simulation.length > 0 ? (
                  <FreeShippingSimulator simulation={simulation} currentFreePct={metrics?.freeShippingPct || 0} />
                ) : <p className="text-sm text-muted-foreground">Sem dados</p>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-emerald-500" />
                  Rentabilidade por UF
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? <Skeleton className="h-[300px]" /> : byState.length > 0 ? (
                  <ProfitabilityHeatmap byState={byState} />
                ) : <p className="text-sm text-muted-foreground">Sem dados</p>}
              </CardContent>
            </Card>
          </div>

          {/* Cost Composition + Distribution Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Layers className="h-4 w-4 text-amber-500" />
                  Composição de Custos por UF
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? <Skeleton className="h-[280px]" /> : byState.length > 0 ? (
                  <CostCompositionChart byState={byState} />
                ) : <p className="text-sm text-muted-foreground">Sem dados</p>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Distribuição de Valores de Frete</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? <Skeleton className="h-[280px]" /> : (
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={distribution} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" tickFormatter={(v) => `${v}%`} />
                      <YAxis dataKey="range" type="category" width={80} tick={{ fontSize: 12 }} />
                      <RechartsTooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const d = payload[0].payload;
                          return (
                            <div className="bg-popover border rounded-lg p-2 shadow-lg">
                              <p className="font-medium">{d.range}</p>
                              <p className="text-sm text-muted-foreground">{formatNumber(d.count)} pedidos ({d.pct.toFixed(1)}%)</p>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="pct" radius={[0, 4, 4, 0]}>
                        {distribution.map((entry, index) => (
                          <Cell key={index} fill={entry.range === "Grátis" ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Frete Grátis por Ticket */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Frete Grátis por Faixa de Ticket</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? <Skeleton className="h-[250px]" /> : (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={ticketRanges.filter((t: any) => t.orders > 0)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={(v) => `${v}%`} />
                    <RechartsTooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0].payload;
                        return (
                          <div className="bg-popover border rounded-lg p-2 shadow-lg">
                            <p className="font-medium">{d.label}</p>
                            <p className="text-sm">{d.orders} pedidos</p>
                            <p className="text-sm">{d.freePct.toFixed(1)}% frete grátis</p>
                            <p className="text-sm text-muted-foreground">Frete médio: {formatCurrency(d.avgShipping)}</p>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="freePct" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* AI Cognitive Card */}
          {hasData && (
            <ShippingCognitiveCard
              metrics={metrics} byState={byState} distribution={distribution}
              ticketRanges={ticketRanges} simulation={simulation} opportunities={opportunities} period={periodLabel}
            />
          )}

          {/* State Table */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                Detalhamento por UF
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? <Skeleton className="h-[300px]" /> : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>UF</TableHead>
                        <TableHead className="text-center">Pedidos</TableHead>
                        <TableHead className="text-right">Receita</TableHead>
                        <TableHead className="text-right">Total Frete</TableHead>
                        <TableHead className="text-right">Frete Médio</TableHead>
                        <TableHead className="text-center">% Grátis</TableHead>
                        <TableHead className="text-right">Frete/Receita</TableHead>
                        <TableHead className="text-right">Margem</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {byState.map((row) => (
                        <TableRow key={row.state}>
                          <TableCell className="font-medium">{row.state}</TableCell>
                          <TableCell className="text-center tabular-nums">{formatNumber(row.orders)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatCurrency(row.revenue)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatCurrency(row.totalShipping)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatCurrency(row.avgShipping)}</TableCell>
                          <TableCell className="text-center">
                            <span className={row.freeShippingPct > 50 ? "text-purple-500" : ""}>{row.freeShippingPct.toFixed(1)}%</span>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            <span className={row.shippingRevenueRatio > 10 ? "text-destructive" : ""}>{row.shippingRevenueRatio.toFixed(1)}%</span>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            <span className={row.profitMarginPct >= 80 ? "text-emerald-500" : row.profitMarginPct >= 70 ? "" : "text-destructive"}>
                              {row.profitMarginPct.toFixed(1)}%
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </AppLayout>
  );
}
