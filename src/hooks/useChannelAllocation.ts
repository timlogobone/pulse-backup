import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { toast } from "sonner";

export interface ChannelAllocation {
  id: string;
  account_id: string;
  year: number;
  month: number;
  meta_pct: number;
  google_pct: number;
  tiktok_pct: number;
}

const DEFAULT_ALLOCATION: Omit<ChannelAllocation, "id" | "account_id" | "year" | "month"> = {
  meta_pct: 80,
  google_pct: 20,
  tiktok_pct: 0,
};

export function useChannelAllocation(year: number, month: number) {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();
  const accountId = currentAccount?.id;

  const queryKey = ["channel-allocation", accountId, year, month];

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      if (!accountId) return null;

      const { data, error } = await supabase
        .from("channel_investment_allocation")
        .select("*")
        .eq("account_id", accountId)
        .eq("year", year)
        .eq("month", month)
        .maybeSingle();

      if (error) throw error;
      return data as ChannelAllocation | null;
    },
    enabled: !!accountId,
  });

  const mutation = useMutation({
    mutationFn: async (allocation: Partial<Omit<ChannelAllocation, "id" | "account_id" | "year" | "month">>) => {
      if (!accountId) throw new Error("No account selected");

      const { data, error } = await supabase
        .from("channel_investment_allocation")
        .upsert(
          {
            account_id: accountId,
            year,
            month,
            ...allocation,
          },
          { onConflict: "account_id,year,month" }
        )
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success("Alocação atualizada");
    },
    onError: (error) => {
      console.error("Error saving allocation:", error);
      toast.error("Erro ao salvar alocação");
    },
  });

  return {
    data: query.data ?? {
      ...DEFAULT_ALLOCATION,
      id: "",
      account_id: accountId ?? "",
      year,
      month,
    },
    isLoading: query.isLoading,
    updateAllocation: mutation.mutate,
    isSaving: mutation.isPending,
  };
}
