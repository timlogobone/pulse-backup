import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { toast } from "sonner";

export interface PlanDrivers {
  id?: string;
  account_id: string;
  year: number;
  retention_rate: number | null;
  approval_rate: number | null;
  conversion_rate: number | null;
  avg_ticket: number | null;
  cps_media: number | null;
}

export interface MonthTarget {
  id?: string;
  account_id: string;
  year: number;
  month: number;
  target_revenue: number;
  target_spend: number;
}

export function usePlanDrivers(year: number) {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["plan-drivers", currentAccount?.id, year],
    queryFn: async () => {
      if (!currentAccount?.id) return null;
      
      const { data, error } = await supabase
        .from("plan_drivers")
        .select("*")
        .eq("account_id", currentAccount.id)
        .eq("year", year)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!currentAccount?.id,
  });

  const mutation = useMutation({
    mutationFn: async (drivers: Partial<PlanDrivers>) => {
      if (!currentAccount?.id) throw new Error("Conta não selecionada");

      const payload = {
        account_id: currentAccount.id,
        year,
        retention_rate: drivers.retention_rate,
        approval_rate: drivers.approval_rate,
        conversion_rate: drivers.conversion_rate,
        avg_ticket: drivers.avg_ticket,
        cps_media: drivers.cps_media,
      };

      const { data, error } = await supabase
        .from("plan_drivers")
        .upsert(payload, { onConflict: "account_id,year" })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plan-drivers", currentAccount?.id, year] });
      toast.success("Drivers salvos com sucesso!");
    },
    onError: (error) => {
      toast.error("Erro ao salvar drivers: " + error.message);
    },
  });

  return { ...query, saveDrivers: mutation.mutate, isSaving: mutation.isPending };
}

export function useMonthTargets(year: number) {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["month-targets", currentAccount?.id, year],
    queryFn: async () => {
      if (!currentAccount?.id) return [];
      
      const { data, error } = await supabase
        .from("plan_month_targets")
        .select("*")
        .eq("account_id", currentAccount.id)
        .eq("year", year)
        .order("month");

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
  });

  const mutation = useMutation({
    mutationFn: async (targets: MonthTarget[]) => {
      if (!currentAccount?.id) throw new Error("Conta não selecionada");

      const payload = targets.map((t) => ({
        account_id: currentAccount.id,
        year,
        month: t.month,
        target_revenue: t.target_revenue || 0,
        target_spend: t.target_spend || 0,
      }));

      const { error } = await supabase
        .from("plan_month_targets")
        .upsert(payload, { onConflict: "account_id,year,month" });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["month-targets", currentAccount?.id, year] });
      toast.success("Metas salvas com sucesso!");
    },
    onError: (error) => {
      toast.error("Erro ao salvar metas: " + error.message);
    },
  });

  return { ...query, saveTargets: mutation.mutate, isSaving: mutation.isPending };
}

export function calculateSensitivity(drivers: PlanDrivers | null, targets: MonthTarget[]) {
  if (!drivers) return [];

  const totalRevenue = targets.reduce((sum, t) => sum + (t.target_revenue || 0), 0);
  const totalSpend = targets.reduce((sum, t) => sum + (t.target_spend || 0), 0);

  const baseRoas = totalSpend > 0 ? totalRevenue / totalSpend : 0;

  const driverImpacts = [
    {
      key: "conversion_rate",
      label: "Taxa de Conversão",
      value: drivers.conversion_rate || 0,
      impact: (drivers.conversion_rate || 0) * 0.1 * totalRevenue * 0.01,
    },
    {
      key: "avg_ticket",
      label: "Ticket Médio",
      value: drivers.avg_ticket || 0,
      impact: (drivers.avg_ticket || 0) * 0.1 * (totalRevenue / (drivers.avg_ticket || 1)) * 0.01,
    },
    {
      key: "approval_rate",
      label: "Taxa de Aprovação",
      value: drivers.approval_rate || 0,
      impact: (drivers.approval_rate || 0) * 0.1 * totalRevenue * 0.008,
    },
    {
      key: "cps_media",
      label: "CPS Mídia",
      value: drivers.cps_media || 0,
      impact: -(drivers.cps_media || 0) * 0.1 * (totalSpend / (drivers.cps_media || 1)) * 0.01,
    },
    {
      key: "retention_rate",
      label: "Taxa de Retenção",
      value: drivers.retention_rate || 0,
      impact: (drivers.retention_rate || 0) * 0.1 * totalRevenue * 0.005,
    },
  ];

  return driverImpacts.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));
}
