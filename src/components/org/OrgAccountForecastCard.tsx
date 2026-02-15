import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Target } from "lucide-react";
import { CardHeaderWithTooltip } from "@/components/shared/CardHeaderWithTooltip";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { AccountRanking } from "@/hooks/useOrgAccountsRanking";

interface OrgAccountForecastCardProps {
  accounts: AccountRanking[];
  isAgency: boolean;
}

export function OrgAccountForecastCard({ accounts, isAgency }: OrgAccountForecastCardProps) {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const dayOfMonth = now.getDate();
  const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();
  const accountIds = accounts.map((a) => a.id);

  const { data: targets } = useQuery({
    queryKey: ["org-forecast-targets", accountIds.join(","), currentYear, currentMonth],
    queryFn: async () => {
      if (accountIds.length === 0) return [];
      const { data } = await supabase
        .from("plan_month_targets")
        .select("account_id, target_revenue")
        .in("account_id", accountIds)
        .eq("year", currentYear)
        .eq("month", currentMonth);
      return data || [];
    },
    enabled: accountIds.length > 0,
    staleTime: 60000,
  });

  const { data: mtdData } = useQuery({
    queryKey: ["org-forecast-mtd", accountIds.join(","), currentYear, currentMonth, dayOfMonth],
    queryFn: async () => {
      if (accountIds.length === 0) return [];
      const startDate = `${currentYear}-${String(currentMonth).padStart(2, "0")}-01`;
      const endDate = `${currentYear}-${String(currentMonth).padStart(2, "0")}-${String(dayOfMonth).padStart(2, "0")}`;
      const { data } = await supabase
        .from("kpi_daily")
        .select("account_id, revenue")
        .in("account_id", accountIds)
        .gte("date", startDate)
        .lte("date", endDate);
      return data || [];
    },
    enabled: accountIds.length > 0,
    staleTime: 60000,
  });

  const forecasts = (targets || []).length > 0
    ? accounts
        .map((acc) => {
          const target = targets!.find((t) => t.account_id === acc.id);
          if (!target || !target.target_revenue) return null;

          const mtdRevenue = (mtdData || [])
            .filter((k) => k.account_id === acc.id)
            .reduce((s, k) => s + (k.revenue || 0), 0);

          const runRate = dayOfMonth > 0 ? (mtdRevenue / dayOfMonth) * daysInMonth : 0;
          const gap = target.target_revenue - runRate;
          const pct = target.target_revenue > 0 ? (runRate / target.target_revenue) * 100 : 0;

          return { id: acc.id, name: acc.name, mtdRevenue, target: target.target_revenue, runRate, gap, pct };
        })
        .filter(Boolean) as { id: string; name: string; mtdRevenue: number; target: number; runRate: number; gap: number; pct: number }[]
    : [];

  forecasts.sort((a, b) => a.pct - b.pct);

  return (
    <Card>
      <CardHeaderWithTooltip
        title="Previsão de Fechamento"
        tooltip={`Projeção baseada no run-rate (receita MTD ÷ ${dayOfMonth} dias × ${daysInMonth} dias). Gap = diferença entre projeção e meta. Contas sem meta não aparecem.`}
        icon={<Target className="h-5 w-5 text-primary" />}
        className="pb-2"
      />
      <CardContent>
        {forecasts.length === 0 ? (
          <div className="text-center py-6">
            <Target className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">
              Nenhuma meta configurada para este mês.
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Configure metas em <strong>Planejamento</strong> para ver projeções de fechamento.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b">
                  <th className="text-left font-medium text-muted-foreground pb-2 pr-2">{isAgency ? "Cliente" : "Loja"}</th>
                  <th className="text-right font-medium text-muted-foreground pb-2 px-2">MTD</th>
                  <th className="text-right font-medium text-muted-foreground pb-2 px-2">Meta</th>
                  <th className="text-right font-medium text-muted-foreground pb-2 px-2">Projeção</th>
                  <th className="text-right font-medium text-muted-foreground pb-2 px-2">Gap</th>
                  <th className="text-center font-medium text-muted-foreground pb-2 pl-2 min-w-[80px]">Atingimento</th>
                </tr>
              </thead>
              <tbody>
                {forecasts.map((f) => (
                  <tr key={f.id} className="border-b border-border/50">
                    <td className="py-2 pr-2 truncate max-w-[120px]" title={f.name}>{f.name}</td>
                    <td className="py-2 px-2 text-right tabular-nums">{formatCurrency(f.mtdRevenue)}</td>
                    <td className="py-2 px-2 text-right tabular-nums">{formatCurrency(f.target)}</td>
                    <td className="py-2 px-2 text-right tabular-nums">{formatCurrency(f.runRate)}</td>
                    <td className={cn("py-2 px-2 text-right tabular-nums font-medium", f.gap > 0 ? "text-red-500" : "text-emerald-500")}>
                      {f.gap > 0 ? "-" : "+"}{formatCurrency(Math.abs(f.gap))}
                    </td>
                    <td className="py-2 pl-2">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              f.pct >= 90 ? "bg-emerald-500" : f.pct >= 70 ? "bg-amber-500" : "bg-red-500"
                            )}
                            style={{ width: `${Math.min(f.pct, 100)}%` }}
                          />
                        </div>
                        <span className={cn(
                          "text-[10px] font-semibold tabular-nums min-w-[32px] text-right",
                          f.pct >= 90 ? "text-emerald-500" : f.pct >= 70 ? "text-amber-500" : "text-red-500"
                        )}>
                          {f.pct.toFixed(0)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
