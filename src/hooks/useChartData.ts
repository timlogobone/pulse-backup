import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format, subDays, startOfMonth, endOfMonth, getDaysInMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { FIXED_WEEKS } from "@/lib/constants";

export interface ChartDataPoint {
  date: string;
  label: string;
  revenue: number;
  spend: number;
  roas: number;
  orders: number;
}

export interface WeeklyChartData {
  week: string;
  real: number;
  projected: number;
}

export function useLast30DaysChart() {
  const { currentAccount } = useApp();
  const today = new Date();
  const startDate = format(subDays(today, 29), "yyyy-MM-dd");
  const endDate = format(today, "yyyy-MM-dd");

  return useQuery({
    queryKey: ["chart-30days", currentAccount?.id],
    queryFn: async (): Promise<ChartDataPoint[]> => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("kpi_daily")
        .select("date, revenue, spend, roas, orders_approved")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate)
        .lte("date", endDate)
        .order("date");

      if (error) throw error;

      // Fill in missing days with zeros
      const result: ChartDataPoint[] = [];
      for (let i = 0; i < 30; i++) {
        const date = format(subDays(today, 29 - i), "yyyy-MM-dd");
        const existing = data?.find((d) => d.date === date);
        
        result.push({
          date,
          label: format(new Date(date), "dd/MM", { locale: ptBR }),
          revenue: existing?.revenue || 0,
          spend: existing?.spend || 0,
          roas: existing?.roas || 0,
          orders: existing?.orders_approved || 0,
        });
      }

      return result;
    },
    enabled: !!currentAccount?.id,
  });
}

export function useMonthlyChart(year: number, month: number) {
  const { currentAccount } = useApp();
  const daysInMonth = getDaysInMonth(new Date(year, month - 1));
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;

  return useQuery({
    queryKey: ["chart-month", currentAccount?.id, year, month],
    queryFn: async (): Promise<ChartDataPoint[]> => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("kpi_daily")
        .select("date, revenue, spend, roas, orders_approved")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate)
        .lte("date", endDate)
        .order("date");

      if (error) throw error;

      // Fill in all days of the month
      const result: ChartDataPoint[] = [];
      for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const existing = data?.find((d) => d.date === dateStr);
        
        result.push({
          date: dateStr,
          label: String(day),
          revenue: existing?.revenue || 0,
          spend: existing?.spend || 0,
          roas: existing?.roas || 0,
          orders: existing?.orders_approved || 0,
        });
      }

      return result;
    },
    enabled: !!currentAccount?.id,
  });
}

export function useWeeklyComparisonChart(year: number, month: number) {
  const { currentAccount } = useApp();
  const daysInMonth = getDaysInMonth(new Date(year, month - 1));
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;

  return useQuery({
    queryKey: ["chart-weekly", currentAccount?.id, year, month],
    queryFn: async (): Promise<WeeklyChartData[]> => {
      if (!currentAccount?.id) return [];

      // Fetch daily data
      const { data: dailyData, error: dailyError } = await supabase
        .from("kpi_daily")
        .select("date, revenue")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate)
        .lte("date", endDate);

      if (dailyError) throw dailyError;

      // Fetch target
      const { data: targetData, error: targetError } = await supabase
        .from("plan_month_targets")
        .select("target_revenue")
        .eq("account_id", currentAccount.id)
        .eq("year", year)
        .eq("month", month)
        .maybeSingle();

      if (targetError) throw targetError;

      // Fetch weekly share model
      const { data: shareModel, error: shareError } = await supabase
        .from("weekly_share_model")
        .select("w1_share, w2_share, w3_share, w4_share")
        .eq("account_id", currentAccount.id)
        .eq("year", year)
        .maybeSingle();

      if (shareError) throw shareError;

      const targetRevenue = targetData?.target_revenue || 0;
      const shares = {
        W1: shareModel?.w1_share || 0.22,
        W2: shareModel?.w2_share || 0.26,
        W3: shareModel?.w3_share || 0.26,
        W4: shareModel?.w4_share || 0.26,
      };

      return FIXED_WEEKS.map((fw) => {
        const endDay = fw.week === "W4" ? daysInMonth : fw.endDay;
        
        const weekDays = dailyData?.filter((d) => {
          const day = parseInt(d.date.split("-")[2]);
          return day >= fw.startDay && day <= endDay;
        }) || [];

        const real = weekDays.reduce((sum, d) => sum + (d.revenue || 0), 0);
        const projected = targetRevenue * shares[fw.week as keyof typeof shares];

        return {
          week: fw.week,
          real,
          projected,
        };
      });
    },
    enabled: !!currentAccount?.id,
  });
}
