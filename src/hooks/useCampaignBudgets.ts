import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { toast } from "sonner";

export interface CampaignBudget {
  id: string;
  account_id: string;
  year: number;
  month: number;
  group_name: string;
  platform: "meta" | "google" | "tiktok";
  budget: number;
  sort_order: number;
}

export function useCampaignBudgets(year: number, month: number) {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();
  const accountId = currentAccount?.id;

  const queryKey = ["campaign-budgets", accountId, year, month];

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      if (!accountId) return [];

      const { data, error } = await supabase
        .from("campaign_budgets")
        .select("*")
        .eq("account_id", accountId)
        .eq("year", year)
        .eq("month", month)
        .order("sort_order", { ascending: true });

      if (error) throw error;
      return (data ?? []) as CampaignBudget[];
    },
    enabled: !!accountId,
  });

  const addMutation = useMutation({
    mutationFn: async (budget: Omit<CampaignBudget, "id" | "account_id" | "year" | "month">) => {
      if (!accountId) throw new Error("No account selected");

      const { data, error } = await supabase
        .from("campaign_budgets")
        .insert({
          account_id: accountId,
          year,
          month,
          ...budget,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => {
      console.error("Error adding budget:", error);
      toast.error("Erro ao adicionar grupo");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<CampaignBudget> & { id: string }) => {
      const { data, error } = await supabase
        .from("campaign_budgets")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => {
      console.error("Error updating budget:", error);
      toast.error("Erro ao atualizar grupo");
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("campaign_budgets")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => {
      console.error("Error removing budget:", error);
      toast.error("Erro ao remover grupo");
    },
  });

  return {
    budgets: query.data ?? [],
    isLoading: query.isLoading,
    addBudget: addMutation.mutate,
    updateBudget: updateMutation.mutate,
    removeBudget: removeMutation.mutate,
    isSaving: addMutation.isPending || updateMutation.isPending || removeMutation.isPending,
  };
}
