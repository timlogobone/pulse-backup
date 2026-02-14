import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { BarChart3 } from "lucide-react";
import { CardHeaderWithTooltip } from "@/components/shared/CardHeaderWithTooltip";
import { formatCurrency } from "@/lib/constants";
import type { AccountRanking } from "@/hooks/useOrgAccountsRanking";

interface OrgDistributionCardProps {
  accounts: AccountRanking[];
}

function getPercentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.floor(sorted.length * p);
  return sorted[Math.min(idx, sorted.length - 1)];
}

export function OrgDistributionCard({ accounts }: OrgDistributionCardProps) {
  if (accounts.length < 3) return null;

  const revenues = [...accounts.map((a) => a.revenue)].sort((a, b) => a - b);
  const roasValues = [...accounts.filter((a) => a.spend > 0).map((a) => a.roas)].sort((a, b) => a - b);
  const tickets = [...accounts.filter((a) => a.orders > 0).map((a) => a.ticket)].sort((a, b) => a - b);

  const metrics = [
    {
      label: "Receita",
      p25: formatCurrency(getPercentile(revenues, 0.25)),
      p50: formatCurrency(getPercentile(revenues, 0.5)),
      p75: formatCurrency(getPercentile(revenues, 0.75)),
    },
    ...(roasValues.length >= 3
      ? [
          {
            label: "ROAS",
            p25: `${getPercentile(roasValues, 0.25).toFixed(2)}x`,
            p50: `${getPercentile(roasValues, 0.5).toFixed(2)}x`,
            p75: `${getPercentile(roasValues, 0.75).toFixed(2)}x`,
          },
        ]
      : []),
    ...(tickets.length >= 3
      ? [
          {
            label: "Ticket Médio",
            p25: formatCurrency(getPercentile(tickets, 0.25)),
            p50: formatCurrency(getPercentile(tickets, 0.5)),
            p75: formatCurrency(getPercentile(tickets, 0.75)),
          },
        ]
      : []),
  ];

  return (
    <Card>
      <CardHeaderWithTooltip
        title="Distribuição de Performance"
        tooltip="Percentis estatísticos das suas contas: P25 = 25% piores ficam abaixo desse valor, P50 = mediana, P75 = 25% melhores ficam acima. Use para identificar outliers e definir benchmarks internos."
        icon={<BarChart3 className="h-5 w-5 text-primary" />}
        className="pb-3"
      />
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left py-2 font-medium text-muted-foreground">Métrica</th>
                <th className="text-right py-2 font-medium text-muted-foreground">P25</th>
                <th className="text-right py-2 font-medium text-muted-foreground">P50</th>
                <th className="text-right py-2 font-medium text-muted-foreground">P75</th>
              </tr>
            </thead>
            <tbody>
              {metrics.map((m) => (
                <tr key={m.label} className="border-b last:border-0">
                  <td className="py-2 font-medium">{m.label}</td>
                  <td className="text-right tabular-nums text-muted-foreground">{m.p25}</td>
                  <td className="text-right tabular-nums font-semibold">{m.p50}</td>
                  <td className="text-right tabular-nums text-muted-foreground">{m.p75}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}