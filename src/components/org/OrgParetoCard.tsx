import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { PieChart as PieChartIcon } from "lucide-react";
import { CardHeaderWithTooltip } from "@/components/shared/CardHeaderWithTooltip";
import { formatCurrency } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { AccountRanking } from "@/hooks/useOrgAccountsRanking";

interface OrgParetoCardProps {
  accounts: AccountRanking[];
  isAgency: boolean;
}

export function OrgParetoCard({ accounts, isAgency }: OrgParetoCardProps) {
  const totalRevenue = accounts.reduce((s, a) => s + a.revenue, 0);
  const hasData = totalRevenue > 0 && accounts.length >= 2;

  const sorted = [...accounts].sort((a, b) => b.revenue - a.revenue);

  const tiers = [
    { label: "Top 1", count: 1 },
    { label: "Top 3", count: Math.min(3, sorted.length) },
    { label: "Top 5", count: Math.min(5, sorted.length) },
  ].filter((t) => t.count <= sorted.length);

  const data = tiers.map((tier) => {
    const tierAccounts = sorted.slice(0, tier.count);
    const tierRevenue = tierAccounts.reduce((s, a) => s + a.revenue, 0);
    const pct = (tierRevenue / totalRevenue) * 100;
    const names = tierAccounts.map((a) => a.name);
    return { ...tier, revenue: tierRevenue, pct, names };
  });

  const label = isAgency ? "clientes" : "contas";

  return (
    <Card>
      <CardHeaderWithTooltip
        title="Concentração de Receita"
        tooltip="Análise Pareto: mostra quanto da receita total está concentrada nos maiores clientes/lojas. Alta concentração (>70% no Top 1) indica risco operacional — se esse cliente sair, o impacto é crítico."
        icon={<PieChartIcon className="h-5 w-5 text-primary" />}
        className="pb-3"
      />
      <CardContent className="space-y-3">
        {!hasData ? (
          <div className="text-center py-6">
            <PieChartIcon className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">
              {accounts.length < 2
                ? "Adicione pelo menos 2 contas para ver a análise de concentração."
                : "Sem dados de receita no período selecionado."}
            </p>
          </div>
        ) : (
          <>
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
                <p className="text-[10px] text-muted-foreground truncate" title={d.names.join(", ")}>
                  {d.names.join(", ")}
                </p>
              </div>
            ))}
            {data[0]?.pct >= 70 && (
              <div className="mt-2 space-y-1">
                <p className="text-xs text-destructive">
                  ⚠ Alta concentração — risco operacional elevado
                </p>
                {sorted.length > 1 && (() => {
                  const rest = sorted.slice(1).filter(a => a.spend > 0);
                  const best = rest.length > 0 ? rest.reduce((b, a) => (a.revenue / a.spend) > (b.revenue / b.spend) ? a : b) : null;
                  return best ? (
                    <p className="text-[11px] text-muted-foreground">
                      💡 Diversifique: <strong>{best.name}</strong> tem ROAS {(best.revenue / best.spend).toFixed(1)}x — considere aumentar investimento.
                    </p>
                  ) : null;
                })()}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}