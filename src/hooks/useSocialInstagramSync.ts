import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { toast } from "sonner";

interface InstagramIntegrationStatus {
  isConnected: boolean;
  hasInstagramId: boolean;
  instagramBusinessId: string | null;
  lastSyncAt: string | null;
  status: string | null;
}

export function useSocialInstagramSync() {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();

  // Check if Meta integration exists and has Instagram configured
  const { data: integrationStatus, isLoading: isCheckingIntegration } = useQuery({
    queryKey: ["instagram-integration-status", currentAccount?.id],
    queryFn: async (): Promise<InstagramIntegrationStatus> => {
      if (!currentAccount?.id) {
        return {
          isConnected: false,
          hasInstagramId: false,
          instagramBusinessId: null,
          lastSyncAt: null,
          status: null,
        };
      }

      const { data: integration, error } = await supabase
        .from("account_integrations")
        .select("*")
        .eq("account_id", currentAccount.id)
        .eq("provider", "meta_ads")
        .maybeSingle();

      if (error) {
        console.error("Error checking integration:", error);
        throw error;
      }

      if (!integration) {
        return {
          isConnected: false,
          hasInstagramId: false,
          instagramBusinessId: null,
          lastSyncAt: null,
          status: null,
        };
      }

      const settings = integration.settings as { instagram_business_id?: string } | null;
      const instagramBusinessId = settings?.instagram_business_id || null;

      return {
        isConnected: integration.status === "connected",
        hasInstagramId: !!instagramBusinessId,
        instagramBusinessId,
        lastSyncAt: integration.last_sync_at,
        status: integration.status,
      };
    },
    enabled: !!currentAccount?.id,
  });

  // Sync Instagram insights for a specific month
  const syncMutation = useMutation({
    mutationFn: async ({ month, year }: { month?: number; year?: number }) => {
      if (!currentAccount?.id) throw new Error("No account selected");

      const { data, error } = await supabase.functions.invoke("sync-instagram-insights", {
        body: {
          accountId: currentAccount.id,
          month,
          year,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      return data;
    },
    onSuccess: (data) => {
      // Invalidate social instagram data queries
      queryClient.invalidateQueries({ queryKey: ["social-instagram", currentAccount?.id] });
      queryClient.invalidateQueries({ queryKey: ["social-instagram-rolling12", currentAccount?.id] });
      queryClient.invalidateQueries({ queryKey: ["instagram-integration-status", currentAccount?.id] });
      
      toast.success(`Dados do Instagram sincronizados para ${data?.data?.month}/${data?.data?.year}`);
    },
    onError: (error) => {
      console.error("Error syncing Instagram:", error);
      toast.error(error instanceof Error ? error.message : "Erro ao sincronizar dados do Instagram");
    },
  });

  // Sync all months (current + previous)
  const syncAllMutation = useMutation({
    mutationFn: async () => {
      if (!currentAccount?.id) throw new Error("No account selected");

      const now = new Date();
      const currentMonth = now.getMonth() + 1;
      const currentYear = now.getFullYear();

      // Sync current month and previous month
      const results = [];
      
      // Current month
      const { data: current, error: currentError } = await supabase.functions.invoke("sync-instagram-insights", {
        body: { accountId: currentAccount.id, month: currentMonth, year: currentYear },
      });
      if (currentError) throw currentError;
      if (current?.error) throw new Error(current.error);
      results.push(current);

      // Previous month
      const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
      const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;
      const { data: previous, error: prevError } = await supabase.functions.invoke("sync-instagram-insights", {
        body: { accountId: currentAccount.id, month: prevMonth, year: prevYear },
      });
      if (prevError) throw prevError;
      if (previous?.error) throw new Error(previous.error);
      results.push(previous);

      return results;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["social-instagram", currentAccount?.id] });
      queryClient.invalidateQueries({ queryKey: ["social-instagram-rolling12", currentAccount?.id] });
      queryClient.invalidateQueries({ queryKey: ["instagram-integration-status", currentAccount?.id] });
      toast.success("Dados do Instagram sincronizados com sucesso!");
    },
    onError: (error) => {
      console.error("Error syncing all Instagram data:", error);
      toast.error(error instanceof Error ? error.message : "Erro ao sincronizar dados do Instagram");
    },
  });

  return {
    integrationStatus,
    isCheckingIntegration,
    syncMonth: syncMutation.mutate,
    syncAll: syncAllMutation.mutate,
    isSyncing: syncMutation.isPending || syncAllMutation.isPending,
  };
}
