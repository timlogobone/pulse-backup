import React, { useState, useCallback, useMemo } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Slider } from "@/components/ui/slider";
import {
  Truck, Gift, DollarSign, TrendingUp, MapPin, BarChart3, Calendar,
  Brain, Sparkles, ChevronDown, ChevronUp, AlertTriangle, Zap, Target,
  ArrowUpRight, ArrowDownRight,
} from "lucide-react";
import { useShippingAnalysis, FreeShippingSimulation, ShippingOpportunity } from "@/hooks/useShippingAnalysis";
import { useApp } from "@/contexts/AppContext";
import { supabase } from "@/integrations/supabase/client";
import { startOfMonth, endOfMonth, subMonths, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ScatterChart,
  Scatter,
  ZAxis,
} from "recharts";
import ReactMarkdown from "react-markdown";

type PeriodOption = "currentMonth" | "lastMonth" | "last3Months";

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR").format(value);
}

function getPeriodDates(period: PeriodOption): { start: Date; end: Date } {
  const now = new Date();
  switch (period) {
    case "currentMonth":
      return { start: startOfMonth(now), end: now };
    case "lastMonth":
      const lastMonth = subMonths(now, 1);
      return { start: startOfMonth(lastMonth), end: endOfMonth(lastMonth) };
    case "last3Months":
      return { start: startOfMonth(subMonths(now, 2)), end: now };
    default:
      return { start: startOfMonth(now), end: now };
  }
}

function getPeriodLabel(period: PeriodOption, start: Date): string {
  if (period === "last3Months") return "Últimos 3 meses";
  return format(start, "MMMM yyyy", { locale: ptBR });
}

// ----- Opportunity Card -----
function OpportunityCard({ opp }: { opp: ShippingOpportunity }) {
  const iconMap = { scale: Zap, optimize: Target, alert: AlertTriangle };
  const colorMap = {
    alto: "text-destructive",
    médio: "text-orange-500",
    baixo: "text-muted-foreground",
  };
  const badgeMap = {
    alto: "destructive" as const,
    médio: "secondary" as const,
    baixo: "outline" as const,
  };
  const Icon = iconMap[opp.type];

  return (
    <div className="flex items-start gap-3 p-3 rounded-lg border bg-card/50">
      <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${colorMap[opp.impact]}`} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-sm font-medium leading-tight">{opp.title}</span>
          <Badge variant={badgeMap[opp.impact]} className="text-[10px] shrink-0">
            {opp.impact}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">{opp.description}</p>
      </div>
      <span className="text-sm font-bold tabular-nums shrink-0">{opp.metric}</span>
    </div>
  );
}

// ----- Profitability Heatmap -----
function ProfitabilityHeatmap({ byState }: { byState: any[] }) {
  const sorted = [...byState].sort((a, b) => b.revenue - a.revenue).slice(0, 15);
  const maxRevenue = Math.max(...sorted.map((s) => s.revenue), 1);

  return (
    <div className="space-y-2">
      {sorted.map((s) => {
        const barWidth = (s.revenue / maxRevenue) * 100;
        const marginColor =
          s.profitMarginPct >= 85 ? "bg-emerald-500" :
          s.profitMarginPct >= 75 ? "bg-primary" :
          s.profitMarginPct >= 65 ? "bg-orange-500" :
          "bg-destructive";

        return (
          <div key={s.state} className="flex items-center gap-3">
            <span className="text-xs font-medium w-8 shrink-0">{s.state}</span>
            <div className="flex-1 relative h-6 bg-muted rounded overflow-hidden">
              <div
                className={`h-full ${marginColor} transition-all duration-500 rounded`}
                style={{ width: `${barWidth}%` }}
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs tabular-nums w-16 text-right">{formatCurrency(s.avgShipping)}</span>
              <span className={`text-xs tabular-nums w-12 text-right font-medium ${
                s.profitMarginPct >= 80 ? "text-emerald-500" :
                s.profitMarginPct >= 70 ? "" :
                "text-destructive"
              }`}>
                {s.profitMarginPct.toFixed(0)}%
              </span>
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

// ----- Free Shipping Simulator -----
function FreeShippingSimulator({ simulation, currentFreePct }: { simulation: FreeShippingSimulation[]; currentFreePct: number }) {
  const [selectedIdx, setSelectedIdx] = useState(2); // default R$200
  const selected = simulation[selectedIdx];

  if (!selected) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">Threshold de Frete Grátis</span>
        <span className="text-lg font-bold">R$ {selected.threshold}</span>
      </div>
      <Slider
        value={[selectedIdx]}
        onValueChange={([v]) => setSelectedIdx(v)}
        min={0}
        max={simulation.length - 1}
        step={1}
        className="w-full"
      />
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>R$ {simulation[0]?.threshold}</span>
        <span>R$ {simulation[simulation.length - 1]?.threshold}</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="p-3 rounded-lg bg-muted/50">
          <span className="text-xs text-muted-foreground">Pedidos com frete grátis</span>
          <div className="text-lg font-bold tabular-nums">{selected.newFreePct.toFixed(0)}%</div>
          <span className="text-[10px] text-muted-foreground">
            era {currentFreePct.toFixed(0)}% → +{(selected.newFreePct - currentFreePct).toFixed(0)}pp
          </span>
        </div>
        <div className="p-3 rounded-lg bg-muted/50">
          <span className="text-xs text-muted-foreground">Custo de absorção</span>
          <div className="text-lg font-bold tabular-nums text-destructive">
            {formatCurrency(selected.additionalFreeCost)}
          </div>
          <span className="text-[10px] text-muted-foreground">
            {selected.newFreeOrders} pedidos
          </span>
        </div>
        <div className="p-3 rounded-lg bg-muted/50">
          <span className="text-xs text-muted-foreground">Upsell estimado</span>
          <div className="text-lg font-bold tabular-nums text-emerald-500">
            {formatCurrency(selected.potentialUpsell)}
          </div>
          <span className="text-[10px] text-muted-foreground">via aumento de ticket</span>
        </div>
        <div className={`p-3 rounded-lg ${selected.netImpact >= 0 ? "bg-emerald-500/10 border border-emerald-500/30" : "bg-destructive/10 border border-destructive/30"}`}>
          <span className="text-xs text-muted-foreground">Impacto líquido</span>
          <div className={`text-lg font-bold tabular-nums flex items-center gap-1 ${selected.netImpact >= 0 ? "text-emerald-500" : "text-destructive"}`}>
            {selected.netImpact >= 0 ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
            {formatCurrency(Math.abs(selected.netImpact))}
          </div>
          <span className="text-[10px] text-muted-foreground">
            {selected.netImpact >= 0 ? "ganho por período" : "custo por período"}
          </span>
        </div>
      </div>
    </div>
  );
}

// ----- AI Cognitive Card -----
function ShippingCognitiveCard({
  metrics, byState, distribution, ticketRanges, simulation, opportunities, period,
}: any) {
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
          context: {
            account: currentAccount.name,
            period,
          },
          metrics,
          byState: byState.slice(0, 15),
          distribution,
          ticketRanges,
          simulation,
          opportunities,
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
            <Button
              size="sm"
              onClick={generate}
              disabled={isLoading || !metrics}
              className="gap-1.5"
            >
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
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-2/3" />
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
  const byState = data?.byState || [];
  const distribution = data?.distribution || [];
  const ticketRanges = data?.ticketRanges || [];
  const simulation = data?.simulation || [];
  const opportunities = data?.opportunities || [];

  const periodLabel = getPeriodLabel(period, start);
  const hasData = metrics && metrics.totalOrders > 0;

  return (
    <AppLayout>
      <div className="flex items-center justify-between mb-6">
        <PageHeader
          title="Análise de Frete"
          description="Custos, rentabilidade por UF, simulador e oportunidades"
        />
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
          <p className="text-muted-foreground max-w-md mx-auto">
            Não há pedidos pagos no período selecionado.
          </p>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { label: "Frete Médio", value: metrics?.avgShippingPaid, icon: DollarSign, color: "text-emerald-500", sub: "pedidos com frete" },
              { label: "% Frete Grátis", value: null, icon: Gift, color: "text-purple-500", sub: `${formatNumber(metrics?.freeShippingCount || 0)} pedidos`, display: `${(metrics?.freeShippingPct || 0).toFixed(1)}%` },
              { label: "Frete / Receita", value: null, icon: BarChart3, color: "text-blue-500", sub: "participação", display: `${(metrics?.shippingRevenueRatio || 0).toFixed(1)}%` },
              { label: "Total Frete", value: metrics?.totalShipping, icon: Truck, color: "text-orange-500", sub: periodLabel },
              { label: "Ticket c/ Frete", value: metrics?.avgTicketWithPaidShipping, icon: TrendingUp, color: "text-emerald-500", sub: "frete pago" },
              { label: "Ticket s/ Frete", value: metrics?.avgTicketWithFreeShipping, icon: Gift, color: "text-purple-500", sub: "frete grátis" },
            ].map((m) => (
              <Card key={m.label} className="bg-card/50">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <m.icon className={`h-4 w-4 ${m.color}`} />
                    <span className="text-xs text-muted-foreground">{m.label}</span>
                  </div>
                  {isLoading ? (
                    <Skeleton className="h-7 w-20" />
                  ) : (
                    <div className="text-xl font-bold tabular-nums">
                      {m.display || formatCurrency(m.value || 0)}
                    </div>
                  )}
                  <p className="text-[10px] text-muted-foreground">{m.sub}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Opportunities */}
          {opportunities.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium flex items-center gap-2">
                <Zap className="h-4 w-4 text-primary" />
                Oportunidades Detectadas
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {opportunities.map((opp, i) => (
                  <OpportunityCard key={i} opp={opp} />
                ))}
              </div>
            </div>
          )}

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
                {isLoading ? (
                  <Skeleton className="h-[300px] w-full" />
                ) : simulation.length > 0 ? (
                  <FreeShippingSimulator
                    simulation={simulation}
                    currentFreePct={metrics?.freeShippingPct || 0}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">Sem dados para simulação</p>
                )}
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
                {isLoading ? (
                  <Skeleton className="h-[300px] w-full" />
                ) : byState.length > 0 ? (
                  <ProfitabilityHeatmap byState={byState} />
                ) : (
                  <p className="text-sm text-muted-foreground">Sem dados</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Distribuição de Valores de Frete</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-[250px] w-full" />
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={distribution} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" tickFormatter={(v) => `${v}%`} />
                      <YAxis dataKey="range" type="category" width={80} tick={{ fontSize: 12 }} />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const d = payload[0].payload;
                          return (
                            <div className="bg-popover border rounded-lg p-2 shadow-lg">
                              <p className="font-medium">{d.range}</p>
                              <p className="text-sm text-muted-foreground">
                                {formatNumber(d.count)} pedidos ({d.pct.toFixed(1)}%)
                              </p>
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

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Frete Grátis por Faixa de Ticket</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-[250px] w-full" />
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={ticketRanges.filter((t: any) => t.orders > 0)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={(v) => `${v}%`} />
                      <Tooltip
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
          </div>

          {/* AI Cognitive Card */}
          {hasData && (
            <ShippingCognitiveCard
              metrics={metrics}
              byState={byState}
              distribution={distribution}
              ticketRanges={ticketRanges}
              simulation={simulation}
              opportunities={opportunities}
              period={periodLabel}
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
              {isLoading ? (
                <Skeleton className="h-[300px] w-full" />
              ) : (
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
                            <span className={row.freeShippingPct > 50 ? "text-purple-500" : ""}>
                              {row.freeShippingPct.toFixed(1)}%
                            </span>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            <span className={row.shippingRevenueRatio > 10 ? "text-destructive" : ""}>
                              {row.shippingRevenueRatio.toFixed(1)}%
                            </span>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            <span className={
                              row.profitMarginPct >= 80 ? "text-emerald-500" :
                              row.profitMarginPct >= 70 ? "" :
                              "text-destructive"
                            }>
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
