import React from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useOrg } from "@/contexts/OrgContext";
import { Card, CardContent } from "@/components/ui/card";
import { CardHeaderWithTooltip } from "@/components/shared/CardHeaderWithTooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { TrendingUp } from "lucide-react";
import { formatCurrency, getDaysInMonth } from "@/lib/constants";
import { calculateProjection, getMethodLabel } from "@/lib/projections";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";

export function OrgProjectionCard() {
  const { currentOrg } = useOrg();

  const { data, isLoading } = useQuery({
    queryKey: ["org-mtd-projection", currentOrg?.id],
    queryFn: async () => {
      if (!currentOrg) return null;

      const { data: accounts } = await supabase
        .from("ecommerce_accounts")
        .select("id")
        .eq("org_id", currentOrg.id)
        .eq("is_active", true);

      if (!accounts || accounts.length === 0) return null;

      const accountIds = accounts.map((a) => a.id);
      const today = new Date();
      const year = today.getFullYear();
      const month = today.getMonth() + 1;
      const currentDay = today.getDate();
      const daysInMonth = getDaysInMonth(year, month);
      const monthStart = format(new Date(year, month - 1, 1), "yyyy-MM-dd");
      const todayStr = format(today, "yyyy-MM-dd");

      const { data: kpiData } = await supabase
        .from("kpi_daily")
        .select("date, revenue")
        .in("account_id", accountIds)
        .gte("date", monthStart)
        .lte("date", todayStr);

      if (!kpiData || kpiData.length === 0) return null;

      const dailyMap = new Map<string, number>();
      for (const k of kpiData) {
        dailyMap.set(k.date, (dailyMap.get(k.date) || 0) + (k.revenue || 0));
      }

      const dailyData = Array.from(dailyMap.entries())
        .map(([date, revenue]) => ({ date, revenue }))
        .sort((a, b) => a.date.localeCompare(b.date));

      const { data: targets } = await supabase
        .from("plan_month_targets")
        .select("target_revenue")
        .in("account_id", accountIds)
        .eq("year", year)
        .eq("month", month);

      const targetRevenue = (targets || []).reduce(
        (s, t) => s + (t.target_revenue || 0),
        0
      );

      const projection = calculateProjection(dailyData, currentDay, daysInMonth);

      return { projection, targetRevenue, currentDay, daysInMonth };
    },
    enabled: !!currentOrg,
    staleTime: 60000,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeaderWithTooltip
          title="Projeção do Mês"
          tooltip="Estimativa de receita ao final do mês com base na tendência atual dos dados."
          icon={<TrendingUp className="h-5 w-5 text-primary" />}
        />
        <CardContent>
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!data) return null;

  const { projection, targetRevenue, currentDay, daysInMonth } = data;
  const pctMonth = ((currentDay / daysInMonth) * 100);
  const gap = targetRevenue > 0 ? projection.base - targetRevenue : null;
  const gapPct = targetRevenue > 0 ? ((gap! / targetRevenue) * 100) : null;
  const mtdPctOfTarget = targetRevenue > 0 ? (projection.mtd / targetRevenue) * 100 : null;

  return (
    <Card>
      <CardHeaderWithTooltip
        title="Projeção do Mês"
        tooltip="Projeção estatística da receita total do mês, baseada nos dados acumulados até hoje. Usa média ponderada nos primeiros dias e média simples após o dia 16. Cenário pessimista usa P25 e otimista usa P75 dos dias anteriores."
        icon={<TrendingUp className="h-5 w-5 text-primary" />}
        className="pb-3"
      />
      <CardContent className="space-y-3">
        {/* Progress bar do mês */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Progresso do mês</span>
            <Badge variant="outline" className="text-[10px] tabular-nums">
              Dia {currentDay}/{daysInMonth} ({pctMonth.toFixed(0)}%)
            </Badge>
          </div>
          <Progress value={pctMonth} className="h-1.5" />
        </div>

        {/* MTD */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Receita MTD</span>
          <span className="font-bold tabular-nums">{formatCurrency(projection.mtd)}</span>
        </div>

        {/* Target progress */}
        {targetRevenue > 0 && mtdPctOfTarget !== null && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Atingimento da Meta</span>
              <span className={cn(
                "font-semibold tabular-nums",
                mtdPctOfTarget >= pctMonth ? "text-emerald-500" : "text-amber-500"
              )}>
                {mtdPctOfTarget.toFixed(1)}%
              </span>
            </div>
            <Progress value={Math.min(mtdPctOfTarget, 100)} className="h-1.5" />
          </div>
        )}

        {/* Projections */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-md border p-2">
            <p className="text-[10px] text-muted-foreground">Pessimista</p>
            <p className="text-sm font-semibold tabular-nums">
              {formatCurrency(projection.pessimistic)}
            </p>
          </div>
          <div className="rounded-md border border-primary/30 bg-primary/5 p-2">
            <p className="text-[10px] text-primary">Base</p>
            <p className="text-sm font-bold tabular-nums">
              {formatCurrency(projection.base)}
            </p>
          </div>
          <div className="rounded-md border p-2">
            <p className="text-[10px] text-muted-foreground">Otimista</p>
            <p className="text-sm font-semibold tabular-nums">
              {formatCurrency(projection.optimistic)}
            </p>
          </div>
        </div>

        {/* Target gap */}
        {targetRevenue > 0 && gap !== null && gapPct !== null && (
          <div className="flex items-center justify-between pt-1 border-t">
            <span className="text-sm text-muted-foreground">Meta</span>
            <div className="text-right">
              <span className="text-sm font-medium tabular-nums">
                {formatCurrency(targetRevenue)}
              </span>
              <span
                className={cn(
                  "ml-2 text-xs font-medium tabular-nums",
                  gap >= 0 ? "text-emerald-500" : "text-destructive"
                )}
              >
                {gap >= 0 ? "+" : ""}{gapPct.toFixed(1)}%
              </span>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-1 border-t">
          <span>Método: {getMethodLabel(projection.method)}</span>
          <span>Confiança: {(projection.confidence * 100).toFixed(0)}%</span>
        </div>
      </CardContent>
    </Card>
  );
}