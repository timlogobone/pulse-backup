import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format, subDays, startOfMonth, getDaysInMonth } from "date-fns";

// ── Types ──

export interface DaySummary {
  revenue: number;
  orders: number;
  sessions: number;
  spend: number;
  roas: number | null;
  cps: number | null;
  convRate: number | null;
  ticket: number | null;
  // Funnel
  viewItem: number;
  addToCart: number;
  initiateCheckout: number;
  purchase: number;
}

export interface SparklinePoint {
  date: string;
  value: number;
}

export interface KpiWithSpark {
  today: number;
  compare: number;
  spark: SparklinePoint[];
}

export interface MtdSummary extends DaySummary {
  targetRevenue: number;
  targetSpend: number;
  targetOrders: number;
  targetSessions: number;
  pctRevenue: number;
  pctSpend: number;
  projectedRevenue: number;
  projectedRevenueOptimistic: number;
}

export interface Alert {
  type: "danger" | "warning" | "success" | "info";
  title: string;
  message: string;
  action?: string;
}

export interface ProductDay {
  itemName: string;
  revenue: number;
  orders: number;
  sharePct: number;
}

export interface ProductAnomaly {
  itemName: string;
  todayRevenue: number;
  avgRevenue: number;
  changePct: number;
  direction: "up" | "down";
}

export interface RevenueDriver {
  label: string;
  impact: number;
  pct: number;
}

export type CompareMode = "d1" | "d7" | "avg7";

export interface DailySummaryData {
  today: DaySummary;
  yesterday: DaySummary;
  compare: DaySummary;
  compareLabel: string;
  avg7d: DaySummary;
  d7: DaySummary;
  sparklines: {
    revenue: SparklinePoint[];
    orders: SparklinePoint[];
    sessions: SparklinePoint[];
    spend: SparklinePoint[];
    roas: SparklinePoint[];
    convRate: SparklinePoint[];
    ticket: SparklinePoint[];
  };
  revenueDrivers: RevenueDriver[];
  diagnosticText: string;
  mtd: MtdSummary;
  alerts: Alert[];
  topProducts: ProductDay[];
  productAnomalies: ProductAnomaly[];
  daysElapsed: number;
  daysInMonth: number;
  series7d: Array<{ date: string; revenue: number; spend: number }>;
}

// ── Helpers ──

function sumField(rows: any[], field: string): number {
  return rows.reduce((s, r) => s + (Number(r[field]) || 0), 0);
}

function buildDay(rows: any[]): DaySummary {
  const revenue = sumField(rows, "revenue");
  const orders = sumField(rows, "orders_approved") || sumField(rows, "orders_paid");
  const sessions = sumField(rows, "sessions");
  const spend = sumField(rows, "spend_facebook") + sumField(rows, "spend_google") + sumField(rows, "spend_tiktok");
  return {
    revenue,
    orders,
    sessions,
    spend,
    roas: spend > 0 ? revenue / spend : null,
    cps: sessions > 0 ? spend / sessions : null,
    convRate: sessions > 0 ? (orders / sessions) * 100 : null,
    ticket: orders > 0 ? revenue / orders : null,
    viewItem: sumField(rows, "users_view_item"),
    addToCart: sumField(rows, "users_add_to_cart"),
    initiateCheckout: sumField(rows, "users_begin_checkout"),
    purchase: orders,
  };
}

function calcDrivers(today: DaySummary, compare: DaySummary): { drivers: RevenueDriver[]; text: string } {
  const dR = today.revenue - compare.revenue;
  if (compare.revenue === 0 || compare.sessions === 0) {
    return { drivers: [], text: "Dados insuficientes para análise de drivers." };
  }

  // Decomposition: Revenue = Sessions × ConvRate × Ticket
  const s0 = compare.sessions, c0 = (compare.convRate || 0) / 100, t0 = compare.ticket || 0;
  const s1 = today.sessions, c1 = (today.convRate || 0) / 100, t1 = today.ticket || 0;

  // Marginal contribution (first-order approximation)
  const impactSessions = (s1 - s0) * c0 * t0;
  const impactConv = s0 * (c1 - c0) * t0;
  const impactTicket = s0 * c0 * (t1 - t0);
  const total = Math.abs(impactSessions) + Math.abs(impactConv) + Math.abs(impactTicket) || 1;

  const drivers: RevenueDriver[] = [
    { label: "Sessões", impact: impactSessions, pct: (impactSessions / total) * 100 },
    { label: "Conversão", impact: impactConv, pct: (impactConv / total) * 100 },
    { label: "Ticket Médio", impact: impactTicket, pct: (impactTicket / total) * 100 },
  ].sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));

  const main = drivers[0];
  const second = drivers[1];
  const direction = dR >= 0 ? "alta" : "queda";
  const mainDir = main.impact >= 0 ? "+" : "";
  const secondDir = second.impact >= 0 ? "+" : "";

  const text = `A ${direction} foi puxada principalmente por ${main.label.toUpperCase()} (${mainDir}${fmtC(main.impact)}). ${second.label} contribuiu com ${secondDir}${fmtC(second.impact)}.`;

  return { drivers, text };
}

function fmtC(v: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);
}

// ── Main Hook ──

export function useDailySummary(compareMode: CompareMode = "d7") {
  const { currentAccount } = useApp();

  return useQuery({
    queryKey: ["daily-summary-v2", currentAccount?.id, compareMode],
    queryFn: async (): Promise<DailySummaryData | null> => {
      if (!currentAccount?.id) return null;

      const now = new Date();
      const todayStr = format(now, "yyyy-MM-dd");
      const yesterdayStr = format(subDays(now, 1), "yyyy-MM-dd");
      const d7Str = format(subDays(now, 7), "yyyy-MM-dd");
      const d14Str = format(subDays(now, 14), "yyyy-MM-dd");
      const monthStartStr = format(startOfMonth(now), "yyyy-MM-dd");
      const daysInMo = getDaysInMonth(now);
      const dayOfMonth = now.getDate();

      // Parallel fetch: 14 days of KPIs, targets, products today + 7d
      const [seriesRes, targetRes, productTodayRes, product7dRes] = await Promise.all([
        supabase
          .from("kpi_daily")
          .select("date, revenue, orders_approved, orders_paid, sessions, spend_facebook, spend_google, spend_tiktok, conv_rate, ticket, roas, cps, users_view_item, users_add_to_cart, users_begin_checkout")
          .eq("account_id", currentAccount.id)
          .gte("date", d14Str)
          .lte("date", todayStr)
          .order("date", { ascending: true }),
        supabase
          .from("plan_month_targets")
          .select("target_revenue, target_spend, target_orders, target_sessions")
          .eq("account_id", currentAccount.id)
          .eq("year", now.getFullYear())
          .eq("month", now.getMonth() + 1)
          .maybeSingle(),
        supabase
          .from("kpi_daily_by_product")
          .select("item_name, revenue, purchase")
          .eq("account_id", currentAccount.id)
          .eq("date", todayStr),
        supabase
          .from("kpi_daily_by_product")
          .select("item_name, revenue, purchase, date")
          .eq("account_id", currentAccount.id)
          .gte("date", format(subDays(now, 7), "yyyy-MM-dd"))
          .lt("date", todayStr),
      ]);

      const allRows = seriesRes.data || [];

      // Build day summaries
      const todayRows = allRows.filter(r => r.date === todayStr);
      const yesterdayRows = allRows.filter(r => r.date === yesterdayStr);
      const d7Rows = allRows.filter(r => r.date === d7Str);

      const today = buildDay(todayRows);
      const yesterday = buildDay(yesterdayRows);
      const d7Day = buildDay(d7Rows);

      // Last 7 days average (excluding today)
      const last7Rows = allRows.filter(r => r.date < todayStr && r.date >= format(subDays(now, 7), "yyyy-MM-dd"));
      const daysWithData7 = new Set(last7Rows.map(r => r.date)).size || 1;
      const sum7 = buildDay(last7Rows);
      const avg7d: DaySummary = {
        revenue: sum7.revenue / daysWithData7,
        orders: sum7.orders / daysWithData7,
        sessions: sum7.sessions / daysWithData7,
        spend: sum7.spend / daysWithData7,
        roas: sum7.roas,
        cps: sum7.cps,
        convRate: sum7.convRate,
        ticket: sum7.ticket,
        viewItem: sum7.viewItem / daysWithData7,
        addToCart: sum7.addToCart / daysWithData7,
        initiateCheckout: sum7.initiateCheckout / daysWithData7,
        purchase: sum7.purchase / daysWithData7,
      };

      // Pick comparison based on mode
      const compareMap: Record<CompareMode, { data: DaySummary; label: string }> = {
        d1: { data: yesterday, label: "vs Ontem" },
        d7: { data: d7Day, label: "vs D-7" },
        avg7: { data: avg7d, label: "vs Média 7d" },
      };
      const compare = compareMap[compareMode].data;
      const compareLabel = compareMap[compareMode].label;

      // Sparklines (last 7 days including today)
      const last8Str = format(subDays(now, 7), "yyyy-MM-dd");
      const sparkRows = allRows.filter(r => r.date >= last8Str);
      const dateSet = [...new Set(sparkRows.map(r => r.date))].sort();
      
      const buildSpark = (field: string | ((r: any) => number)): SparklinePoint[] =>
        dateSet.map(d => {
          const dayRows = sparkRows.filter(r => r.date === d);
          const val = typeof field === "function"
            ? field(dayRows)
            : sumField(dayRows, field);
          return { date: d, value: val };
        });

      const sparklines = {
        revenue: buildSpark("revenue"),
        orders: buildSpark((rows: any[]) => sumField(rows, "orders_approved") || sumField(rows, "orders_paid")),
        sessions: buildSpark("sessions"),
        spend: buildSpark((rows: any[]) => sumField(rows, "spend_facebook") + sumField(rows, "spend_google") + sumField(rows, "spend_tiktok")),
        roas: buildSpark((rows: any[]) => {
          const rev = sumField(rows, "revenue");
          const sp = sumField(rows, "spend_facebook") + sumField(rows, "spend_google") + sumField(rows, "spend_tiktok");
          return sp > 0 ? rev / sp : 0;
        }),
        convRate: buildSpark((rows: any[]) => {
          const ord = sumField(rows, "orders_approved") || sumField(rows, "orders_paid");
          const ses = sumField(rows, "sessions");
          return ses > 0 ? (ord / ses) * 100 : 0;
        }),
        ticket: buildSpark((rows: any[]) => {
          const rev = sumField(rows, "revenue");
          const ord = sumField(rows, "orders_approved") || sumField(rows, "orders_paid");
          return ord > 0 ? rev / ord : 0;
        }),
      };

      // Revenue vs Spend series (7 days)
      const series7d = dateSet.map(d => {
        const dayRows = sparkRows.filter(r => r.date === d);
        return {
          date: d,
          revenue: sumField(dayRows, "revenue"),
          spend: sumField(dayRows, "spend_facebook") + sumField(dayRows, "spend_google") + sumField(dayRows, "spend_tiktok"),
        };
      });

      // Revenue drivers
      const { drivers: revenueDrivers, text: diagnosticText } = calcDrivers(today, compare);

      // MTD
      const mtdRows = allRows.filter(r => r.date >= monthStartStr && r.date <= todayStr);
      const mtdBase = buildDay(mtdRows);
      const target = targetRes.data;
      const targetRevenue = target?.target_revenue || 0;
      const targetSpend = target?.target_spend || 0;
      const targetOrders = target?.target_orders || 0;
      const targetSessions = target?.target_sessions || 0;

      const pctRevenue = targetRevenue > 0 ? (mtdBase.revenue / targetRevenue) * 100 : 0;
      const pctSpend = targetSpend > 0 ? (mtdBase.spend / targetSpend) * 100 : 0;
      const projectedRevenue = dayOfMonth > 0 ? (mtdBase.revenue / dayOfMonth) * daysInMo : 0;
      
      // Optimistic: based on last 7 days run rate
      const last7Revenue = sparklines.revenue.reduce((s, p) => s + p.value, 0);
      const last7Days = sparklines.revenue.length || 1;
      const dailyAvg7 = last7Revenue / last7Days;
      const remainingDays = daysInMo - dayOfMonth;
      const projectedRevenueOptimistic = mtdBase.revenue + (dailyAvg7 * remainingDays);

      const mtd: MtdSummary = {
        ...mtdBase,
        targetRevenue,
        targetSpend,
        targetOrders,
        targetSessions,
        pctRevenue,
        pctSpend,
        projectedRevenue,
        projectedRevenueOptimistic,
      };

      // Products
      const prodToday = productTodayRes.data || [];
      const totalRevDay = prodToday.reduce((s, p) => s + (Number(p.revenue) || 0), 0);
      const topProducts: ProductDay[] = prodToday
        .filter(p => p.item_name)
        .map(p => ({
          itemName: p.item_name || "",
          revenue: Number(p.revenue) || 0,
          orders: Number(p.purchase) || 0,
          sharePct: totalRevDay > 0 ? ((Number(p.revenue) || 0) / totalRevDay) * 100 : 0,
        }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);

      // Product anomalies
      const prod7d = product7dRes.data || [];
      const prod7dMap = new Map<string, number[]>();
      for (const p of prod7d) {
        if (!p.item_name) continue;
        const arr = prod7dMap.get(p.item_name) || [];
        arr.push(Number(p.revenue) || 0);
        prod7dMap.set(p.item_name, arr);
      }

      const productAnomalies: ProductAnomaly[] = [];
      for (const p of prodToday) {
        if (!p.item_name) continue;
        const hist = prod7dMap.get(p.item_name);
        if (!hist || hist.length < 3) continue;
        const avgRev = hist.reduce((s, v) => s + v, 0) / hist.length;
        if (avgRev < 1) continue;
        const todayRev = Number(p.revenue) || 0;
        const changePct = ((todayRev - avgRev) / avgRev) * 100;
        
        // Only significant products (>5% of avg revenue or significant absolute)
        const avgTotalDay = totalRevDay > 0 ? (avgRev / totalRevDay) * 100 : 0;
        if (avgTotalDay < 3 && avgRev < 100) continue;
        
        if (changePct <= -35) {
          productAnomalies.push({ itemName: p.item_name, todayRevenue: todayRev, avgRevenue: avgRev, changePct, direction: "down" });
        } else if (changePct >= 50) {
          productAnomalies.push({ itemName: p.item_name, todayRevenue: todayRev, avgRevenue: avgRev, changePct, direction: "up" });
        }
      }
      productAnomalies.sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));

      // ── Alerts ──
      const alerts: Alert[] = [];
      const ref = compareMode === "avg7" ? avg7d : compareMode === "d7" ? d7Day : yesterday;
      const refLabel = compareMode === "avg7" ? "média 7d" : compareMode === "d7" ? "D-7" : "ontem";

      // Revenue drop
      if (ref.revenue > 0 && today.revenue < ref.revenue * 0.7) {
        const drop = ((1 - today.revenue / ref.revenue) * 100).toFixed(0);
        alerts.push({ type: "danger", title: "Queda de receita", message: `Hoje está ${drop}% abaixo de ${refLabel}.`, action: "Verifique campanhas e disponibilidade do site." });
      }

      // Sessions drop
      if (ref.sessions > 0 && today.sessions < ref.sessions * 0.7) {
        const drop = ((1 - today.sessions / ref.sessions) * 100).toFixed(0);
        alerts.push({ type: "danger", title: "Sessões em queda", message: `Sessões caíram ${drop}% vs ${refLabel}.`, action: "Verifique entrega de anúncios e status do GA4." });
      }

      // Conversion drop
      if (today.convRate !== null && ref.convRate !== null && ref.convRate > 0) {
        const convDrop = ((ref.convRate - today.convRate) / ref.convRate) * 100;
        if (convDrop > 25) {
          alerts.push({ type: "danger", title: "Conversão em queda", message: `Taxa caiu ${convDrop.toFixed(0)}% vs ${refLabel}.`, action: "Revise checkout, frete, oferta ou meios de pagamento." });
        }
      }

      // Ticket drop
      if (today.ticket !== null && ref.ticket !== null && ref.ticket > 0) {
        const ticketDrop = ((ref.ticket - today.ticket) / ref.ticket) * 100;
        if (ticketDrop > 20) {
          alerts.push({ type: "warning", title: "Ticket médio caiu", message: `Ticket ${ticketDrop.toFixed(0)}% menor vs ${refLabel}.`, action: "Analise mix de produtos, cupons e frete grátis." });
        }
      }

      // Investment up + ROAS down
      if (today.spend > 0 && ref.spend > 0 && today.roas !== null && ref.roas !== null) {
        const spendUp = today.spend > ref.spend * 1.15;
        const roasDown = today.roas < ref.roas * 0.85;
        if (spendUp && roasDown) {
          alerts.push({ type: "danger", title: "Investimento sem retorno", message: `Investimento subiu mas ROAS caiu vs ${refLabel}.`, action: "Revise segmentação e criativos das campanhas." });
        }
      }

      // ROAS below 2x MTD
      if (mtd.roas !== null && mtd.roas < 2 && mtd.spend > 100) {
        alerts.push({ type: "warning", title: "ROAS MTD baixo", message: `ROAS acumulado em ${mtd.roas.toFixed(2)}x — abaixo de 2x.`, action: "Considere realocar budget para campanhas mais eficientes." });
      }

      // Funnel anomaly: checkout → purchase
      if (today.initiateCheckout > 0 && avg7d.initiateCheckout > 0) {
        const todayCheckoutRate = today.purchase / today.initiateCheckout;
        const avgCheckoutRate = avg7d.purchase / avg7d.initiateCheckout;
        if (avgCheckoutRate > 0 && todayCheckoutRate < avgCheckoutRate * 0.7) {
          const drop = ((1 - todayCheckoutRate / avgCheckoutRate) * 100).toFixed(0);
          alerts.push({ type: "warning", title: "Vazamento no checkout", message: `Taxa checkout→compra caiu ${drop}% vs média 7d.`, action: "Verifique meios de pagamento, frete e erros no checkout." });
        }
      }

      // Pacing behind
      const pctElapsed = dayOfMonth / daysInMo;
      if (pctElapsed > 0.3 && pctRevenue < (pctElapsed * 100) * 0.85 && targetRevenue > 0) {
        alerts.push({ type: "warning", title: "Meta em risco", message: `${pctRevenue.toFixed(0)}% da meta com ${(pctElapsed * 100).toFixed(0)}% do mês.`, action: "Aumente investimento ou melhore conversão para recuperar o ritmo." });
      }

      // Positive: on track
      if (targetRevenue > 0 && projectedRevenue >= targetRevenue * 0.95) {
        alerts.push({ type: "success", title: "No ritmo", message: `Projeção de ${fmtC(projectedRevenue)} — meta alcançável.` });
      }

      return {
        today,
        yesterday,
        compare,
        compareLabel,
        avg7d,
        d7: d7Day,
        sparklines,
        revenueDrivers,
        diagnosticText,
        mtd,
        alerts,
        topProducts,
        productAnomalies,
        daysElapsed: dayOfMonth,
        daysInMonth: daysInMo,
        series7d,
      };
    },
    enabled: !!currentAccount?.id,
    staleTime: 1000 * 60 * 2,
  });
}
