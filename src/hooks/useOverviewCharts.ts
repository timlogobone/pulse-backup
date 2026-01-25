import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format, getDaysInMonth, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

export interface DailyChartPoint {
  date: string;
  label: string;
  value: number;
}

export interface OverviewChartData {
  revenueByDay: DailyChartPoint[];
  sessionsByDay: DailyChartPoint[];
  ordersByDay: DailyChartPoint[];
  spendByDay: DailyChartPoint[];
}

export function useOverviewCharts(year: number, month: number) {
  const { currentAccount } = useApp();
  
  const today = new Date();
  const currentDay = today.getFullYear() === year && today.getMonth() + 1 === month
    ? today.getDate()
    : getDaysInMonth(new Date(year, month - 1));

  const daysInMonth = getDaysInMonth(new Date(year, month - 1));
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;

  return useQuery({
    queryKey: ["overview-charts", currentAccount?.id, year, month],
    queryFn: async (): Promise<OverviewChartData> => {
      if (!currentAccount?.id) {
        return { revenueByDay: [], sessionsByDay: [], ordersByDay: [], spendByDay: [] };
      }

      const { data, error } = await supabase
        .from("kpi_daily")
        .select("date, revenue, sessions, orders_paid, spend_facebook, spend_google, spend_tiktok")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate)
        .lte("date", endDate)
        .order("date");

      if (error) throw error;

      const revenueByDay: DailyChartPoint[] = [];
      const sessionsByDay: DailyChartPoint[] = [];
      const ordersByDay: DailyChartPoint[] = [];
      const spendByDay: DailyChartPoint[] = [];

      for (let day = 1; day <= currentDay; day++) {
        const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const existing = data?.find((d) => d.date === dateStr);
        const label = format(parseISO(dateStr), "dd/MM", { locale: ptBR });
        
        const spend = existing 
          ? (existing.spend_facebook || 0) + (existing.spend_google || 0) + (existing.spend_tiktok || 0)
          : 0;

        revenueByDay.push({ date: dateStr, label, value: existing?.revenue || 0 });
        sessionsByDay.push({ date: dateStr, label, value: existing?.sessions || 0 });
        ordersByDay.push({ date: dateStr, label, value: existing?.orders_paid || 0 });
        spendByDay.push({ date: dateStr, label, value: spend });
      }

      return { revenueByDay, sessionsByDay, ordersByDay, spendByDay };
    },
    enabled: !!currentAccount?.id,
  });
}
