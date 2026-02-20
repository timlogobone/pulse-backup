import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format, differenceInDays, startOfWeek, subWeeks, endOfWeek, isWithinInterval } from "date-fns";
import { ptBR } from "date-fns/locale";

export interface GoogleAdsKpis {
  spend: number;
  conversions: number;
  cpa: number;
  clicks: number;
  impressions: number;
  ctr: number;
  cpc: number;
}

export interface GoogleAdsWeekly {
  label: string;
  dateRange: string;
  startDate: string;
  endDate: string;
  kpis: GoogleAdsKpis;
}

export interface GoogleAdsDailyPoint {
  date: string;
  spend: number;
  conversions: number;
  cpa: number;
  clicks: number;
  impressions: number;
  ctr: number;
  cpc: number;
}

function buildKpis(rows: any[]): GoogleAdsKpis {
  const spend = rows.reduce((s, r) => s + (r.spend_google || 0), 0);
  const conversions = rows.reduce((s, r) => s + (r.conversoes_google || 0), 0);
  const clicks = rows.reduce((s, r) => s + (r.clicks_google || 0), 0);
  const impressions = rows.reduce((s, r) => s + (r.impressions_google || 0), 0);
  return {
    spend,
    conversions,
    cpa: conversions > 0 ? spend / conversions : 0,
    clicks,
    impressions,
    ctr: impressions > 0 ? (clicks / impressions) * 100 : 0,
    cpc: clicks > 0 ? spend / clicks : 0,
  };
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
        .select("date, spend_google, conversoes_google, clicks_google, impressions_google")
        .eq("account_id", currentAccount.id)
        .gte("date", startStr)
        .lte("date", endStr)
        .order("date", { ascending: true });
      if (error) throw error;

      const currentKpis = buildKpis(current || []);

      // Daily series
      const dailySeries: GoogleAdsDailyPoint[] = (current || []).map((r) => {
        const spend = r.spend_google || 0;
        const conversions = r.conversoes_google || 0;
        const clicks = r.clicks_google || 0;
        const impressions = r.impressions_google || 0;
        return {
          date: r.date,
          spend,
          conversions,
          cpa: conversions > 0 ? spend / conversions : 0,
          clicks,
          impressions,
          ctr: impressions > 0 ? (clicks / impressions) * 100 : 0,
          cpc: clicks > 0 ? spend / clicks : 0,
        };
      });

      let compKpis: GoogleAdsKpis | null = null;
      if (compStartStr && compEndStr) {
        const { data: comp } = await supabase
          .from("kpi_daily")
          .select("spend_google, conversoes_google, clicks_google, impressions_google")
          .eq("account_id", currentAccount.id)
          .gte("date", compStartStr)
          .lte("date", compEndStr);

        const raw = buildKpis(comp || []);

        if (normalizeDays) {
          const compDays = differenceInDays(compEndDate!, compStartDate!) + 1;
          const factor = compDays > 0 ? normalizeDays / compDays : 1;
          compKpis = {
            ...raw,
            spend: raw.spend * factor,
            conversions: raw.conversions * factor,
            clicks: raw.clicks * factor,
            impressions: raw.impressions * factor,
            // CPA, CTR, CPC are ratios — don't normalize
          };
        } else {
          compKpis = raw;
        }
      }

      // Weekly aggregation (last 4 weeks)
      const weeks: GoogleAdsWeekly[] = [];
      const now = endDate;
      for (let i = 3; i >= 0; i--) {
        const wStart = startOfWeek(subWeeks(now, i), { weekStartsOn: 1 });
        const wEnd = endOfWeek(subWeeks(now, i), { weekStartsOn: 1 });
        const wStartStr = format(wStart, "yyyy-MM-dd");
        const wEndStr = format(wEnd, "yyyy-MM-dd");
        const weekRows = (current || []).filter((r) => {
          const d = new Date(r.date + "T00:00:00");
          return isWithinInterval(d, { start: wStart, end: wEnd });
        });
        const wKpis = buildKpis(weekRows);
        weeks.push({
          label: `Sem ${format(wStart, "dd/MM")}`,
          dateRange: `${format(wStart, "dd/MM", { locale: ptBR })} – ${format(wEnd, "dd/MM", { locale: ptBR })}`,
          startDate: wStartStr,
          endDate: wEndStr,
          kpis: wKpis,
        });
      }

      return { currentKpis, compKpis, dailySeries, weeks };
    },
    enabled: !!currentAccount?.id,
  });
}
