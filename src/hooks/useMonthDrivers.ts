import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { toast } from "sonner";

export interface MonthDriver {
  id?: string;
  account_id: string;
  year: number;
  month: number;
  retention_rate: number | null;
  approval_rate: number | null;
  conv_rate: number | null;
  ticket: number | null;
  cps_media: number | null;
  spend_media: number | null;
  spend_grupos: number | null;
  spend_impulso: number | null;
  sessions_organic: number | null;
}

export interface CalculatedMetrics {
  // Investment
  spend_total: number;
  // Traffic
  sessions_media: number;
  sessions_total: number;
  cps_total: number;
  pct_sessions_media: number;
  // Orders
  orders_captured: number;
  orders_acquisition: number;
  orders_retention: number;
  orders_billed: number;
  // Revenue
  revenue_captured: number;
  revenue_acquisition: number;
  revenue_retention: number;
  revenue_billed: number;
  revenue_cancelled: number;
  // Efficiency
  roas_captured: number;
  roas_billed: number;
  cpa: number;
  cac: number;
  pct_media: number;
  // Rates
  pct_acquisition: number;
  pct_retention: number;
}

// Calculate all derived metrics from editable drivers
export function calculateMetricsFromDrivers(driver: Partial<MonthDriver>): CalculatedMetrics {
  const retentionRate = (driver.retention_rate || 0) / 100;
  const approvalRate = (driver.approval_rate || 0) / 100;
  const convRate = (driver.conv_rate || 0) / 100;
  const ticket = driver.ticket || 0;
  const cpsMedia = driver.cps_media || 0;
  const spendMedia = driver.spend_media || 0;
  const spendGrupos = driver.spend_grupos || 0;
  const spendImpulso = driver.spend_impulso || 0;
  const sessionsOrganic = driver.sessions_organic || 0;

  // Investment total
  const spend_total = spendMedia + spendGrupos + spendImpulso;

  // Traffic calculations
  const sessions_media = cpsMedia > 0 ? spendMedia / cpsMedia : 0;
  const sessions_total = sessions_media + sessionsOrganic;

  // Orders calculations
  const orders_captured = sessions_total * convRate;
  const orders_retention = orders_captured * retentionRate;
  const orders_acquisition = orders_captured * (1 - retentionRate);
  const orders_billed = orders_captured * approvalRate;

  // Revenue calculations
  const revenue_captured = orders_captured * ticket;
  const revenue_retention = revenue_captured * retentionRate;
  const revenue_acquisition = revenue_captured * (1 - retentionRate);
  const revenue_billed = revenue_captured * approvalRate;
  const revenue_cancelled = revenue_captured - revenue_billed;

  // Efficiency calculations - use spend_total for all efficiency metrics
  const roas_captured = spend_total > 0 ? revenue_captured / spend_total : 0;
  const roas_billed = spend_total > 0 ? revenue_billed / spend_total : 0;
  const cpa = orders_captured > 0 ? spend_total / orders_captured : 0;
  const cac = orders_acquisition > 0 ? spend_total / orders_acquisition : 0;
  const pct_media = revenue_captured > 0 ? (spend_total / revenue_captured) * 100 : 0;

  // Percentage breakdown
  const pct_acquisition = (1 - retentionRate) * 100;
  const pct_retention = retentionRate * 100;

  // CPS total (cost per session considering all investment)
  const cps_total = sessions_total > 0 ? spend_total / sessions_total : 0;

  // Pct sessions from media
  const pct_sessions_media = sessions_total > 0 ? (sessions_media / sessions_total) * 100 : 0;

  return {
    spend_total,
    sessions_media,
    sessions_total,
    cps_total,
    pct_sessions_media,
    orders_captured,
    orders_acquisition,
    orders_retention,
    orders_billed,
    revenue_captured,
    revenue_acquisition,
    revenue_retention,
    revenue_billed,
    revenue_cancelled,
    roas_captured,
    roas_billed,
    cpa,
    cac,
    pct_media,
    pct_acquisition,
    pct_retention,
  };
}

export function useMonthDrivers(year: number) {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["month-drivers", currentAccount?.id, year],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("plan_month_drivers")
        .select("*")
        .eq("account_id", currentAccount.id)
        .eq("year", year)
        .order("month");

      if (error) throw error;
      return (data || []) as MonthDriver[];
    },
    enabled: !!currentAccount?.id,
  });

  const mutation = useMutation({
    mutationFn: async ({
      month,
      field,
      value,
    }: {
      month: number;
      field: keyof MonthDriver;
      value: number;
    }) => {
      if (!currentAccount?.id) throw new Error("Conta não selecionada");

      const payload = {
        account_id: currentAccount.id,
        year,
        month,
        [field]: value,
      };

      const { error } = await supabase
        .from("plan_month_drivers")
        .upsert(payload, { onConflict: "account_id,year,month" });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["month-drivers", currentAccount?.id, year],
      });
    },
    onError: (error) => {
      toast.error("Erro ao salvar: " + error.message);
    },
  });

  // Bulk save for importing/resetting
  const bulkMutation = useMutation({
    mutationFn: async (drivers: Partial<MonthDriver>[]) => {
      if (!currentAccount?.id) throw new Error("Conta não selecionada");

      const payload = drivers.map((d) => ({
        account_id: currentAccount.id,
        year,
        month: d.month,
        retention_rate: d.retention_rate,
        approval_rate: d.approval_rate,
        conv_rate: d.conv_rate,
        ticket: d.ticket,
        cps_media: d.cps_media,
        spend_media: d.spend_media,
        spend_grupos: d.spend_grupos,
        spend_impulso: d.spend_impulso,
        sessions_organic: d.sessions_organic,
      }));

      const { error } = await supabase
        .from("plan_month_drivers")
        .upsert(payload, { onConflict: "account_id,year,month" });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["month-drivers", currentAccount?.id, year],
      });
      toast.success("Drivers salvos com sucesso!");
    },
    onError: (error) => {
      toast.error("Erro ao salvar drivers: " + error.message);
    },
  });

  const updateDriver = (month: number, field: keyof MonthDriver, value: number) => {
    mutation.mutate({ month, field, value });
  };

  return {
    ...query,
    updateDriver,
    bulkSave: bulkMutation.mutate,
    isSaving: mutation.isPending || bulkMutation.isPending,
  };
}
