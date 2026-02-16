import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format, subDays, startOfMonth, getDaysInMonth } from "date-fns";

export interface DaySummary {
  revenue: number;
  orders: number;
  sessions: number;
  spend: number;
  roas: number | null;
  cps: number | null;
  convRate: number | null;
  ticket: number | null;
}

export interface MtdSummary extends DaySummary {
  targetRevenue: number;
  targetSpend: number;
  targetOrders: number;
  targetSessions: number;
  pctRevenue: number;
  pctSpend: number;
  projectedRevenue: number;
}

export interface Alert {
  type: "warning" | "danger" | "success";
  title: string;
  message: string;
}

export interface DailySummaryData {
  today: DaySummary;
  yesterday: DaySummary;
  mtd: MtdSummary;
  alerts: Alert[];
  daysElapsed: number;
  daysInMonth: number;
}

function sumField(rows: any[], field: string): number {
  return rows.reduce((s, r) => s + (r[field] || 0), 0);
}

export function useDailySummary() {
  const { currentAccount } = useApp();

  return useQuery({
    queryKey: ["daily-summary", currentAccount?.id],
    queryFn: async (): Promise<DailySummaryData | null> => {
      if (!currentAccount?.id) return null;

      const now = new Date();
      const todayStr = format(now, "yyyy-MM-dd");
      const yesterdayStr = format(subDays(now, 1), "yyyy-MM-dd");
      const monthStartStr = format(startOfMonth(now), "yyyy-MM-dd");
      const daysInMo = getDaysInMonth(now);
      const dayOfMonth = now.getDate();

      // Parallel: today, yesterday, MTD, targets
      const [todayRes, yesterdayRes, mtdRes, targetRes] = await Promise.all([
        supabase
          .from("kpi_daily")
          .select("revenue, orders_approved, sessions, spend_facebook, spend_google, spend_tiktok, orders_captured, orders_paid, conv_rate, ticket, products_count")
          .eq("account_id", currentAccount.id)
          .eq("date", todayStr),
        supabase
          .from("kpi_daily")
          .select("revenue, orders_approved, sessions, spend_facebook, spend_google, spend_tiktok, orders_captured, orders_paid, conv_rate, ticket")
          .eq("account_id", currentAccount.id)
          .eq("date", yesterdayStr),
        supabase
          .from("kpi_daily")
          .select("revenue, orders_approved, sessions, spend_facebook, spend_google, spend_tiktok, orders_captured, orders_paid, conv_rate, ticket, roas, cps")
          .eq("account_id", currentAccount.id)
          .gte("date", monthStartStr)
          .lte("date", todayStr),
        supabase
          .from("plan_month_targets")
          .select("target_revenue, target_spend, target_orders, target_sessions")
          .eq("account_id", currentAccount.id)
          .eq("year", now.getFullYear())
          .eq("month", now.getMonth() + 1)
          .maybeSingle(),
      ]);

      const buildDay = (rows: any[]): DaySummary => {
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
        };
      };

      const today = buildDay(todayRes.data || []);
      const yesterday = buildDay(yesterdayRes.data || []);

      const mtdRows = mtdRes.data || [];
      const mtdBase = buildDay(mtdRows);

      const target = targetRes.data;
      const targetRevenue = target?.target_revenue || 0;
      const targetSpend = target?.target_spend || 0;
      const targetOrders = target?.target_orders || 0;
      const targetSessions = target?.target_sessions || 0;

      const pctRevenue = targetRevenue > 0 ? (mtdBase.revenue / targetRevenue) * 100 : 0;
      const pctSpend = targetSpend > 0 ? (mtdBase.spend / targetSpend) * 100 : 0;

      // Projection: run-rate
      const projectedRevenue = dayOfMonth > 0 ? (mtdBase.revenue / dayOfMonth) * daysInMo : 0;

      const mtd: MtdSummary = {
        ...mtdBase,
        targetRevenue,
        targetSpend,
        targetOrders,
        targetSessions,
        pctRevenue,
        pctSpend,
        projectedRevenue,
      };

      // Alerts
      const alerts: Alert[] = [];

      // Revenue drop: today < 70% of yesterday
      if (yesterday.revenue > 0 && today.revenue < yesterday.revenue * 0.7) {
        const drop = ((1 - today.revenue / yesterday.revenue) * 100).toFixed(0);
        alerts.push({ type: "danger", title: "Queda de receita", message: `Hoje está ${drop}% abaixo de ontem` });
      }

      // ROAS below 2x
      if (mtd.roas !== null && mtd.roas < 2) {
        alerts.push({ type: "warning", title: "ROAS baixo", message: `ROAS MTD em ${mtd.roas.toFixed(2)}x — abaixo de 2x` });
      }

      // Pacing behind: past 40% of month but below 35% of target
      const pctElapsed = dayOfMonth / daysInMo;
      if (pctElapsed > 0.4 && pctRevenue < (pctElapsed * 100) * 0.85 && targetRevenue > 0) {
        alerts.push({ type: "warning", title: "Meta em risco", message: `${pctRevenue.toFixed(0)}% da meta com ${(pctElapsed * 100).toFixed(0)}% do mês` });
      }

      // Conversion drop
      if (today.convRate !== null && yesterday.convRate !== null && yesterday.convRate > 0) {
        const convDrop = ((yesterday.convRate - today.convRate) / yesterday.convRate) * 100;
        if (convDrop > 30) {
          alerts.push({ type: "danger", title: "Conversão caiu", message: `Taxa de conversão caiu ${convDrop.toFixed(0)}% vs ontem` });
        }
      }

      // Positive: on track
      if (targetRevenue > 0 && projectedRevenue >= targetRevenue * 0.95) {
        alerts.push({ type: "success", title: "No ritmo", message: `Projeção de ${fmtC(projectedRevenue)} — meta alcançável` });
      }

      return {
        today,
        yesterday,
        mtd,
        alerts,
        daysElapsed: dayOfMonth,
        daysInMonth: daysInMo,
      };
    },
    enabled: !!currentAccount?.id,
    staleTime: 1000 * 60 * 2,
  });
}

function fmtC(v: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);
}
