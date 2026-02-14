import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChart as PieChartIcon } from "lucide-react";
import { formatCurrency } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { AccountRanking } from "@/hooks/useOrgAccountsRanking";

interface OrgParetoCardProps {
  accounts: AccountRanking[];
  isAgency: boolean;
}

export function OrgParetoCard({ accounts, isAgency }: OrgParetoCardProps) {
  const totalRevenue = accounts.reduce((s, a) => s + a.revenue, 0);

  if (totalRevenue === 0 || accounts.length < 2) return null;

  const sorted = [...accounts].sort((a, b) => b.revenue - a.revenue);

  const tiers = [
    { label: "Top 1", count: 1 },
    { label: "Top 3", count: Math.min(3, sorted.length) },
    { label: "Top 5", count: Math.min(5, sorted.length) },
  ].filter((t) => t.count <= sorted.length);

  const data = tiers.map((tier) => {
    const tierRevenue = sorted.slice(0, tier.count).reduce((s, a) => s + a.revenue, 0);
    const pct = (tierRevenue / totalRevenue) * 100;
    return { ...tier, revenue: tierRevenue, pct };
  });

  const label = isAgency ? "clientes" : "contas";

  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-2 pb-3">
        <PieChartIcon className="h-5 w-5 text-primary" />
        <CardTitle className="text-base">Concentração de Receita</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {data.map((d) => (
          <div key={d.label} className="space-y-1">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {d.label} {label} ({d.count}/{accounts.length})
              </span>
              <span className="font-semibold tabular-nums">{d.pct.toFixed(1)}%</span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  d.pct >= 80 ? "bg-destructive" : d.pct >= 60 ? "bg-yellow-500" : "bg-primary"
                )}
                style={{ width: `${Math.min(d.pct, 100)}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {formatCurrency(d.revenue)} de {formatCurrency(totalRevenue)}
            </p>
          </div>
        ))}
        {data[0]?.pct >= 70 && (
          <p className="text-xs text-destructive mt-2">
            ⚠ Alta concentração — risco operacional elevado
          </p>
        )}
      </CardContent>
    </Card>
  );
}
