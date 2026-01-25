import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { toast } from "sonner";

export interface ManualKpi {
  id: string;
  account_id: string;
  year: number;
  month: number;
  retention_rate: number | null;
  orders_pending: number | null;
  revenue_pending: number | null;
  notes: string | null;
  updated_at: string | null;
  created_at: string | null;
}

export interface ManualKpiInput {
  month: number;
  retention_rate?: number | null;
  orders_pending?: number | null;
  revenue_pending?: number | null;
  notes?: string | null;
}

export function useManualKpi(year: number) {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["manual-kpi", currentAccount?.id, year],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("kpi_monthly_manual")
        .select("*")
        .eq("account_id", currentAccount.id)
        .eq("year", year);

      if (error) throw error;
      return (data || []) as ManualKpi[];
    },
    enabled: !!currentAccount?.id,
  });

  const mutation = useMutation({
    mutationFn: async (values: ManualKpiInput) => {
      if (!currentAccount?.id) throw new Error("Conta não selecionada");

      const { error } = await supabase
        .from("kpi_monthly_manual")
        .upsert(
          {
            account_id: currentAccount.id,
            year,
            month: values.month,
            retention_rate: values.retention_rate,
            orders_pending: values.orders_pending,
            revenue_pending: values.revenue_pending,
            notes: values.notes,
          },
          { onConflict: "account_id,year,month" }
        );

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["manual-kpi", currentAccount?.id, year] });
      toast.success("Dados salvos!");
    },
    onError: (error) => {
      toast.error("Erro ao salvar: " + error.message);
    },
  });

  // Transform array to record by month for easier access
  const dataByMonth: Record<number, ManualKpi> = {};
  query.data?.forEach((item) => {
    dataByMonth[item.month] = item;
  });

  return {
    data: query.data || [],
    dataByMonth,
    isLoading: query.isLoading,
    updateManualKpi: mutation.mutate,
    isUpdating: mutation.isPending,
  };
}
