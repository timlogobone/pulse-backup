import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { FIXED_WEEKS } from "@/lib/constants";
import { getDaysInMonth } from "date-fns";

export interface MonthlyWeekData {
  month: number;
  monthName: string;
  w1Revenue: number;
  w2Revenue: number;
  w3Revenue: number;
  w4Revenue: number;
  totalRevenue: number;
  w1Share: number;
  w2Share: number;
  w3Share: number;
  w4Share: number;
}

export interface ForecastData {
  year: number;
  monthlyData: MonthlyWeekData[];
  avgShares: {
    w1: number;
    w2: number;
    w3: number;
    w4: number;
  };
  currentModel: {
    w1_share: number | null;
    w2_share: number | null;
    w3_share: number | null;
    w4_share: number | null;
    method: string | null;
    months_included: number | null;
  } | null;
  closedMonths: number[];
}

const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

function getWeekForDay(day: number, daysInMonth: number): string | null {
  for (const fw of FIXED_WEEKS) {
    const endDay = fw.week === "W4" ? daysInMonth : fw.endDay;
    if (day >= fw.startDay && day <= endDay) {
      return fw.week;
    }
  }
  return null;
}

export function useForecast(year: number) {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();
  const today = new Date();
  const currentMonth = today.getMonth() + 1;
  const currentYear = today.getFullYear();

  const query = useQuery({
    queryKey: ["forecast", currentAccount?.id, year],
    queryFn: async (): Promise<ForecastData | null> => {
      if (!currentAccount?.id) return null;

      // Determine closed months (all months before current if same year, all 12 if past year)
      const closedMonths: number[] = [];
      if (year < currentYear) {
        for (let m = 1; m <= 12; m++) closedMonths.push(m);
      } else if (year === currentYear) {
        for (let m = 1; m < currentMonth; m++) closedMonths.push(m);
      }

      // Fetch all daily data for the year
      const startDate = `${year}-01-01`;
      const endDate = `${year}-12-31`;

      const { data: dailyData, error: dailyError } = await supabase
        .from("kpi_daily")
        .select("date, revenue")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate)
        .lte("date", endDate);

      if (dailyError) throw dailyError;

      // Fetch current weekly share model
      const { data: modelData, error: modelError } = await supabase
        .from("weekly_share_model")
        .select("*")
        .eq("account_id", currentAccount.id)
        .eq("year", year)
        .maybeSingle();

      if (modelError) throw modelError;

      // Calculate weekly revenue for each closed month
      const monthlyData: MonthlyWeekData[] = [];

      for (const month of closedMonths) {
        const daysInMonth = getDaysInMonth(new Date(year, month - 1));
        const monthStr = String(month).padStart(2, "0");

        // Filter daily data for this month
        const monthDays = (dailyData || []).filter((d) => {
          const [y, m] = d.date.split("-");
          return parseInt(m) === month;
        });

        // Aggregate by week
        const weekRevenue = { W1: 0, W2: 0, W3: 0, W4: 0 };

        for (const dayData of monthDays) {
          const day = parseInt(dayData.date.split("-")[2]);
          const week = getWeekForDay(day, daysInMonth);
          if (week && weekRevenue[week as keyof typeof weekRevenue] !== undefined) {
            weekRevenue[week as keyof typeof weekRevenue] += dayData.revenue || 0;
          }
        }

        const totalRevenue = weekRevenue.W1 + weekRevenue.W2 + weekRevenue.W3 + weekRevenue.W4;

        monthlyData.push({
          month,
          monthName: MONTH_NAMES[month - 1],
          w1Revenue: weekRevenue.W1,
          w2Revenue: weekRevenue.W2,
          w3Revenue: weekRevenue.W3,
          w4Revenue: weekRevenue.W4,
          totalRevenue,
          w1Share: totalRevenue > 0 ? weekRevenue.W1 / totalRevenue : 0,
          w2Share: totalRevenue > 0 ? weekRevenue.W2 / totalRevenue : 0,
          w3Share: totalRevenue > 0 ? weekRevenue.W3 / totalRevenue : 0,
          w4Share: totalRevenue > 0 ? weekRevenue.W4 / totalRevenue : 0,
        });
      }

      // Calculate average shares across all closed months
      const avgShares = { w1: 0, w2: 0, w3: 0, w4: 0 };
      if (monthlyData.length > 0) {
        const sum = monthlyData.reduce(
          (acc, m) => ({
            w1: acc.w1 + m.w1Share,
            w2: acc.w2 + m.w2Share,
            w3: acc.w3 + m.w3Share,
            w4: acc.w4 + m.w4Share,
          }),
          { w1: 0, w2: 0, w3: 0, w4: 0 }
        );
        avgShares.w1 = sum.w1 / monthlyData.length;
        avgShares.w2 = sum.w2 / monthlyData.length;
        avgShares.w3 = sum.w3 / monthlyData.length;
        avgShares.w4 = sum.w4 / monthlyData.length;
      } else {
        // Default shares if no data
        avgShares.w1 = 0.22;
        avgShares.w2 = 0.26;
        avgShares.w3 = 0.26;
        avgShares.w4 = 0.26;
      }

      return {
        year,
        monthlyData,
        avgShares,
        currentModel: modelData
          ? {
              w1_share: modelData.w1_share,
              w2_share: modelData.w2_share,
              w3_share: modelData.w3_share,
              w4_share: modelData.w4_share,
              method: modelData.method,
              months_included: modelData.months_included,
            }
          : null,
        closedMonths,
      };
    },
    enabled: !!currentAccount?.id,
  });

  const saveModelMutation = useMutation({
    mutationFn: async (shares: { w1: number; w2: number; w3: number; w4: number }) => {
      if (!currentAccount?.id) throw new Error("No account selected");

      const { error } = await supabase
        .from("weekly_share_model")
        .upsert(
          {
            account_id: currentAccount.id,
            year,
            w1_share: shares.w1,
            w2_share: shares.w2,
            w3_share: shares.w3,
            w4_share: shares.w4,
            method: "ytd_average",
            months_included: query.data?.closedMonths.length || 0,
          },
          { onConflict: "account_id,year" }
        );

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["forecast", currentAccount?.id, year] });
      queryClient.invalidateQueries({ queryKey: ["month-pacing"] });
    },
  });

  return {
    ...query,
    saveModel: saveModelMutation.mutate,
    isSaving: saveModelMutation.isPending,
  };
}
