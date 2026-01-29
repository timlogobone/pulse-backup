import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { format, subDays } from "date-fns";

interface UseSyncCreativesOptions {
  accountId: string | undefined;
  onSuccess?: () => void;
}

export function useCreativeSync({ accountId, onSuccess }: UseSyncCreativesOptions) {
  const [isSyncing, setIsSyncing] = useState(false);
  const { toast } = useToast();

  const syncCreatives = useCallback(
    async (days: number = 30) => {
      if (!accountId) {
        toast({
          title: "Erro",
          description: "Conta não selecionada.",
          variant: "destructive",
        });
        return;
      }

      setIsSyncing(true);

      try {
        const dateTo = format(new Date(), "yyyy-MM-dd");
        const dateFrom = format(subDays(new Date(), days - 1), "yyyy-MM-dd");

        const { data, error } = await supabase.functions.invoke(
          "sync-meta-ads-creatives",
          {
            body: {
              accountId,
              dateFrom,
              dateTo,
            },
          }
        );

        if (error) {
          throw error;
        }

        if (data?.error) {
          throw new Error(data.error);
        }

        toast({
          title: "Sincronização concluída",
          description: `${data?.recordsSynced || 0} registros sincronizados de ${data?.totalAds || 0} anúncios.`,
        });

        onSuccess?.();
      } catch (error) {
        console.error("Erro ao sincronizar criativos:", error);
        toast({
          title: "Erro na sincronização",
          description:
            error instanceof Error
              ? error.message
              : "Falha ao sincronizar criativos do Meta Ads.",
          variant: "destructive",
        });
      } finally {
        setIsSyncing(false);
      }
    },
    [accountId, toast, onSuccess]
  );

  return {
    syncCreatives,
    isSyncing,
  };
}
