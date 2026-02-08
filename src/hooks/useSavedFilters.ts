import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";

export interface SavedFilter {
  id: string;
  name: string;
  rules: Record<string, any>;
  created_at: string;
  updated_at: string;
}

interface UseSavedFiltersParams {
  filterKey: string; // e.g., 'regional_ads', 'creative_radar'
}

export function useSavedFilters({ filterKey }: UseSavedFiltersParams) {
  const { currentAccount } = useApp();
  const { appUser } = useAuth();
  const queryClient = useQueryClient();

  const queryKey = ["saved-filters", currentAccount?.id, appUser?.id, filterKey];

  // Fetch saved filters
  const { data: filters = [], isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      if (!currentAccount?.id || !appUser?.id) return [];

      const { data, error } = await supabase
        .from("user_saved_filters")
        .select("id, name, rules, created_at, updated_at")
        .eq("account_id", currentAccount.id)
        .eq("user_id", appUser.id)
        .eq("filter_key", filterKey)
        .order("name", { ascending: true });

      if (error) throw error;
      return (data || []) as SavedFilter[];
    },
    enabled: !!currentAccount?.id && !!appUser?.id,
    staleTime: 5 * 60 * 1000,
  });

  // Save filter mutation
  const saveFilter = useMutation({
    mutationFn: async ({ name, rules }: { name: string; rules: Record<string, any> }) => {
      if (!currentAccount?.id || !appUser?.id) {
        throw new Error("Account or user not found");
      }

      const { data, error } = await supabase
        .from("user_saved_filters")
        .upsert(
          {
            account_id: currentAccount.id,
            user_id: appUser.id,
            filter_key: filterKey,
            name,
            rules,
          },
          {
            onConflict: "account_id,user_id,filter_key,name",
          }
        )
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast({
        title: "Filtro salvo",
        description: "Seu filtro foi salvo com sucesso.",
      });
    },
    onError: (error) => {
      console.error("Error saving filter:", error);
      toast({
        title: "Erro ao salvar filtro",
        description: "Não foi possível salvar o filtro. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  // Delete filter mutation
  const deleteFilter = useMutation({
    mutationFn: async (filterId: string) => {
      const { error } = await supabase
        .from("user_saved_filters")
        .delete()
        .eq("id", filterId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast({
        title: "Filtro removido",
        description: "Seu filtro foi removido com sucesso.",
      });
    },
    onError: (error) => {
      console.error("Error deleting filter:", error);
      toast({
        title: "Erro ao remover filtro",
        description: "Não foi possível remover o filtro. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  return {
    filters,
    isLoading,
    saveFilter: saveFilter.mutate,
    deleteFilter: deleteFilter.mutate,
    isSaving: saveFilter.isPending,
    isDeleting: deleteFilter.isPending,
  };
}
