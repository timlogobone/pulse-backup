import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { toast } from "sonner";
import { getDaysInMonth, format, parseISO } from "date-fns";

export interface DailyKPI {
  id?: string;
  account_id: string;
  date: string;
  revenue: number;
  spend: number;
  sessions: number;
  orders_paid: number;
  orders_approved: number;
  roas: number | null;
  cps: number | null;
  conv_rate: number | null;
  approval_rate: number | null;
  ticket: number | null;
}

export function calculateDerivedMetrics(data: Partial<DailyKPI>): Partial<DailyKPI> {
  const revenue = data.revenue || 0;
  const spend = data.spend || 0;
  const sessions = data.sessions || 0;
  const orders_paid = data.orders_paid || 0;
  const orders_approved = data.orders_approved || 0;

  return {
    ...data,
    roas: spend > 0 ? revenue / spend : null,
    cps: orders_paid > 0 ? spend / orders_paid : null,
    conv_rate: sessions > 0 ? (orders_paid / sessions) * 100 : null,
    approval_rate: orders_paid > 0 ? (orders_approved / orders_paid) * 100 : null,
    ticket: orders_approved > 0 ? revenue / orders_approved : null,
  };
}

export function useDailyData(year: number, month: number) {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();

  const daysInMonth = getDaysInMonth(new Date(year, month - 1));
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;

  const query = useQuery({
    queryKey: ["daily-kpi", currentAccount?.id, year, month],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("kpi_daily")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate)
        .lte("date", endDate)
        .order("date");

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
  });

  const mutation = useMutation({
    mutationFn: async (kpi: Partial<DailyKPI>) => {
      if (!currentAccount?.id) throw new Error("Conta não selecionada");

      const calculated = calculateDerivedMetrics(kpi);

      const payload = {
        account_id: currentAccount.id,
        date: kpi.date,
        revenue: kpi.revenue || 0,
        spend: kpi.spend || 0,
        sessions: kpi.sessions || 0,
        orders_paid: kpi.orders_paid || 0,
        orders_approved: kpi.orders_approved || 0,
        roas: calculated.roas,
        cps: calculated.cps,
        conv_rate: calculated.conv_rate,
        approval_rate: calculated.approval_rate,
        ticket: calculated.ticket,
      };

      const { data, error } = await supabase
        .from("kpi_daily")
        .upsert(payload, { onConflict: "account_id,date" })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["daily-kpi", currentAccount?.id, year, month] });
    },
    onError: (error) => {
      toast.error("Erro ao salvar dados: " + error.message);
    },
  });

  // Generate all days of the month with data or empty
  const allDays: DailyKPI[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const existing = query.data?.find((d) => d.date === dateStr);
    
    if (existing) {
      allDays.push(existing as DailyKPI);
    } else {
      allDays.push({
        account_id: currentAccount?.id || "",
        date: dateStr,
        revenue: 0,
        spend: 0,
        sessions: 0,
        orders_paid: 0,
        orders_approved: 0,
        roas: null,
        cps: null,
        conv_rate: null,
        approval_rate: null,
        ticket: null,
      });
    }
  }

  // Calculate MTD totals
  const mtdTotals = {
    revenue: allDays.reduce((sum, d) => sum + (d.revenue || 0), 0),
    spend: allDays.reduce((sum, d) => sum + (d.spend || 0), 0),
    sessions: allDays.reduce((sum, d) => sum + (d.sessions || 0), 0),
    orders_paid: allDays.reduce((sum, d) => sum + (d.orders_paid || 0), 0),
    orders_approved: allDays.reduce((sum, d) => sum + (d.orders_approved || 0), 0),
  };

  const mtdDerived = calculateDerivedMetrics(mtdTotals);

  return {
    ...query,
    allDays,
    mtdTotals: { ...mtdTotals, ...mtdDerived },
    saveDay: mutation.mutate,
    isSaving: mutation.isPending,
  };
}
