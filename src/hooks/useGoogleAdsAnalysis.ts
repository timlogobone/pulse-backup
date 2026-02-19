import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format, differenceInDays } from "date-fns";

export interface GoogleAdsKpis {
  spend: number;
  conversions: number;
  cpa: number;
}

export function useGoogleAdsAnalysis(
  startDate: Date,
  endDate: Date,
  compStartDate: Date | null,
  compEndDate: Date | null,
  normalizeDays?: number
) {
  const { currentAccount } = useApp();
  const startStr = format(startDate, "yyyy-MM-dd");
  const endStr = format(endDate, "yyyy-MM-dd");
  const compStartStr = compStartDate ? format(compStartDate, "yyyy-MM-dd") : null;
  const compEndStr = compEndDate ? format(compEndDate, "yyyy-MM-dd") : null;

  return useQuery({
    queryKey: ["google-ads-analysis", currentAccount?.id, startStr, endStr, compStartStr, compEndStr, normalizeDays],
    queryFn: async () => {
      if (!currentAccount?.id) return null;

      const { data: current, error } = await supabase
        .from("kpi_daily")
        .select("spend_google, conversoes_google")
        .eq("account_id", currentAccount.id)
        .gte("date", startStr)
        .lte("date", endStr);
      if (error) throw error;

      const cSpend = (current || []).reduce((s, r) => s + (r.spend_google || 0), 0);
      const cConv = (current || []).reduce((s, r) => s + (r.conversoes_google || 0), 0);
      const currentKpis: GoogleAdsKpis = { spend: cSpend, conversions: cConv, cpa: cConv > 0 ? cSpend / cConv : 0 };

      let compKpis: GoogleAdsKpis | null = null;
      if (compStartStr && compEndStr) {
        const { data: comp } = await supabase
          .from("kpi_daily")
          .select("spend_google, conversoes_google")
          .eq("account_id", currentAccount.id)
          .gte("date", compStartStr)
          .lte("date", compEndStr);
        
        const pSpend = (comp || []).reduce((s, r) => s + (r.spend_google || 0), 0);
        const pConv = (comp || []).reduce((s, r) => s + (r.conversoes_google || 0), 0);
        
        if (normalizeDays) {
          const compDays = differenceInDays(compEndDate!, compStartDate!) + 1;
          const factor = compDays > 0 ? normalizeDays / compDays : 1;
          compKpis = { spend: pSpend * factor, conversions: pConv * factor, cpa: pConv > 0 ? pSpend / pConv : 0 };
        } else {
          compKpis = { spend: pSpend, conversions: pConv, cpa: pConv > 0 ? pSpend / pConv : 0 };
        }
      }

      return { currentKpis, compKpis };
    },
    enabled: !!currentAccount?.id,
  });
}
