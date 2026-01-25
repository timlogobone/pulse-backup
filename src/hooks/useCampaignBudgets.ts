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
    onMutate: async (newData) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey });

      // Snapshot previous value
      const previousBudgets = queryClient.getQueryData<CampaignBudget[]>(queryKey);

      // Optimistically update cache
      if (previousBudgets) {
        queryClient.setQueryData<CampaignBudget[]>(queryKey, (old) =>
          old?.map((b) => (b.id === newData.id ? { ...b, ...newData } : b)) ?? []
        );
      }

      return { previousBudgets };
    },
    onError: (error, _newData, context) => {
      // Rollback on error
      if (context?.previousBudgets) {
        queryClient.setQueryData(queryKey, context.previousBudgets);
      }
      console.error("Error updating budget:", error);
      toast.error("Erro ao atualizar grupo");
    },
    onSettled: () => {
      // Always refetch after mutation
      queryClient.invalidateQueries({ queryKey });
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

  const reorderMutation = useMutation({
    mutationFn: async (items: { id: string; sort_order: number }[]) => {
      // Update all items in parallel
      const updates = items.map(({ id, sort_order }) =>
        supabase
          .from("campaign_budgets")
          .update({ sort_order })
          .eq("id", id)
      );

      await Promise.all(updates);
    },
    onMutate: async (newOrder) => {
      await queryClient.cancelQueries({ queryKey });
      const previousBudgets = queryClient.getQueryData<CampaignBudget[]>(queryKey);

      if (previousBudgets) {
        const reordered = previousBudgets
          .map((b) => {
            const newItem = newOrder.find((item) => item.id === b.id);
            return newItem ? { ...b, sort_order: newItem.sort_order } : b;
          })
          .sort((a, b) => a.sort_order - b.sort_order);
        
        queryClient.setQueryData(queryKey, reordered);
      }

      return { previousBudgets };
    },
    onError: (error, _newData, context) => {
      if (context?.previousBudgets) {
        queryClient.setQueryData(queryKey, context.previousBudgets);
      }
      console.error("Error reordering budgets:", error);
      toast.error("Erro ao reordenar grupos");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  const copyFromPreviousMonthMutation = useMutation({
    mutationFn: async () => {
      if (!accountId) throw new Error("No account selected");

      // Calculate previous month
      const prevMonth = month === 1 ? 12 : month - 1;
      const prevYear = month === 1 ? year - 1 : year;

      // Fetch previous month budgets
      const { data: prevBudgets, error: fetchError } = await supabase
        .from("campaign_budgets")
        .select("*")
        .eq("account_id", accountId)
        .eq("year", prevYear)
        .eq("month", prevMonth)
        .order("sort_order", { ascending: true });

      if (fetchError) throw fetchError;
      if (!prevBudgets || prevBudgets.length === 0) {
        throw new Error("Nenhum planejamento encontrado no mês anterior");
      }

      // Insert copies for current month
      const newBudgets = prevBudgets.map((b, index) => ({
        account_id: accountId,
        year,
        month,
        group_name: b.group_name,
        platform: b.platform,
        budget: b.budget,
        sort_order: index,
      }));

      const { error: insertError } = await supabase
        .from("campaign_budgets")
        .insert(newBudgets);

      if (insertError) throw insertError;
      return newBudgets.length;
    },
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey });
      toast.success(`${count} grupos copiados do mês anterior`);
    },
    onError: (error: Error) => {
      console.error("Error copying from previous month:", error);
      toast.error(error.message || "Erro ao copiar do mês anterior");
    },
  });

  const isSaving = 
    addMutation.isPending || 
    updateMutation.isPending || 
    removeMutation.isPending || 
    reorderMutation.isPending || 
    copyFromPreviousMonthMutation.isPending;

  return {
    budgets: query.data ?? [],
    isLoading: query.isLoading,
    addBudget: addMutation.mutate,
    updateBudget: updateMutation.mutate,
    removeBudget: removeMutation.mutate,
    reorderBudgets: reorderMutation.mutate,
    copyFromPreviousMonth: copyFromPreviousMonthMutation.mutate,
    isSaving,
    isCopying: copyFromPreviousMonthMutation.isPending,
  };
}
