import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { FIXED_WEEKS } from "@/lib/constants";
import { getDaysInMonth } from "date-fns";

export interface WeekData {
  week: string;
  startDay: number;
  endDay: number;
  daysTotal: number;
  daysElapsed: number;
  revenue: number;
  spend: number;
  orders: number;
  revenuePerDay: number;
  spendPerDay: number;
  ordersPerDay: number;
  realShare: number;
  projShare: number;
}

export interface MonthPacingData {
  weeks: WeekData[];
  mtd: {
    revenue: number;
    spend: number;
    orders: number;
    roas: number;
  };
  target: {
    revenue: number;
    spend: number;
    roasPlan: number;
  };
  projection: {
    byRhythm: number;
    gapToTarget: number;
    avgPerDayNeeded: number;
    daysRemaining: number;
    daysElapsed: number;
    status: "ahead" | "on_track" | "behind";
  };
}

export function useMonthPacing(year: number, month: number) {
  const { currentAccount } = useApp();
  const today = new Date();
  const currentDay = today.getFullYear() === year && today.getMonth() + 1 === month 
    ? today.getDate() 
    : getDaysInMonth(new Date(year, month - 1));

  const daysInMonth = getDaysInMonth(new Date(year, month - 1));
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;

  return useQuery({
    queryKey: ["month-pacing", currentAccount?.id, year, month],
    queryFn: async (): Promise<MonthPacingData | null> => {
      if (!currentAccount?.id) return null;

      // Fetch daily KPIs
      const { data: dailyData, error: dailyError } = await supabase
        .from("kpi_daily")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate)
        .lte("date", endDate);

      if (dailyError) throw dailyError;

      // Fetch month targets
      const { data: targetData, error: targetError } = await supabase
        .from("plan_month_targets")
        .select("*")
        .eq("account_id", currentAccount.id)
        .eq("year", year)
        .eq("month", month)
        .maybeSingle();

      if (targetError) throw targetError;

      // Fetch weekly share model
      const { data: shareModel, error: shareError } = await supabase
        .from("weekly_share_model")
        .select("*")
        .eq("account_id", currentAccount.id)
        .eq("year", year)
        .maybeSingle();

      if (shareError) throw shareError;

      // Default proj shares if no model
      const projShares = {
        W1: shareModel?.w1_share || 0.22,
        W2: shareModel?.w2_share || 0.26,
        W3: shareModel?.w3_share || 0.26,
        W4: shareModel?.w4_share || 0.26,
      };

      // Calculate week data
      const weeks: WeekData[] = FIXED_WEEKS.map((fw) => {
        const endDay = fw.week === "W4" ? daysInMonth : fw.endDay;
        const daysTotal = endDay - fw.startDay + 1;
        
        // Days elapsed in this week
        let daysElapsed = 0;
        if (currentDay >= fw.startDay) {
          daysElapsed = Math.min(currentDay - fw.startDay + 1, daysTotal);
        }

        // Filter daily data for this week
        const weekDays = dailyData?.filter((d) => {
          const day = parseInt(d.date.split("-")[2]);
          return day >= fw.startDay && day <= endDay;
        }) || [];

        const revenue = weekDays.reduce((sum, d) => sum + (d.revenue || 0), 0);
        const spend = weekDays.reduce((sum, d) => sum + (d.spend || 0), 0);
        const orders = weekDays.reduce((sum, d) => sum + (d.orders_approved || 0), 0);

        return {
          week: fw.week,
          startDay: fw.startDay,
          endDay,
          daysTotal,
          daysElapsed,
          revenue,
          spend,
          orders,
          revenuePerDay: daysElapsed > 0 ? revenue / daysElapsed : 0,
          spendPerDay: daysElapsed > 0 ? spend / daysElapsed : 0,
          ordersPerDay: daysElapsed > 0 ? orders / daysElapsed : 0,
          realShare: 0, // calculated below
          projShare: projShares[fw.week as keyof typeof projShares],
        };
      });

      // Calculate MTD totals
      const mtdRevenue = weeks.reduce((sum, w) => sum + w.revenue, 0);
      const mtdSpend = weeks.reduce((sum, w) => sum + w.spend, 0);
      const mtdOrders = weeks.reduce((sum, w) => sum + w.orders, 0);

      // Calculate real shares
      if (mtdRevenue > 0) {
        weeks.forEach((w) => {
          w.realShare = w.revenue / mtdRevenue;
        });
      }

      // Target data
      const targetRevenue = targetData?.target_revenue || 0;
      const targetSpend = targetData?.target_spend || 0;
      const roasPlan = targetSpend > 0 ? targetRevenue / targetSpend : 0;

      // Projection calculations
      const daysElapsed = currentDay;
      const daysRemaining = daysInMonth - currentDay;
      const avgPerDayActual = daysElapsed > 0 ? mtdRevenue / daysElapsed : 0;
      const byRhythm = avgPerDayActual * daysInMonth;
      const gapToTarget = targetRevenue - mtdRevenue;
      const avgPerDayNeeded = daysRemaining > 0 ? gapToTarget / daysRemaining : 0;

      // Status determination
      let status: "ahead" | "on_track" | "behind" = "on_track";
      const expectedProgress = daysElapsed / daysInMonth;
      const actualProgress = targetRevenue > 0 ? mtdRevenue / targetRevenue : 0;
      
      if (actualProgress > expectedProgress + 0.05) {
        status = "ahead";
      } else if (actualProgress < expectedProgress - 0.05) {
        status = "behind";
      }

      return {
        weeks,
        mtd: {
          revenue: mtdRevenue,
          spend: mtdSpend,
          orders: mtdOrders,
          roas: mtdSpend > 0 ? mtdRevenue / mtdSpend : 0,
        },
        target: {
          revenue: targetRevenue,
          spend: targetSpend,
          roasPlan,
        },
        projection: {
          byRhythm,
          gapToTarget,
          avgPerDayNeeded,
          daysRemaining,
          daysElapsed,
          status,
        },
      };
    },
    enabled: !!currentAccount?.id,
  });
}
