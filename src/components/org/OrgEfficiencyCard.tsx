import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Activity } from "lucide-react";
import { CardHeaderWithTooltip } from "@/components/shared/CardHeaderWithTooltip";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/constants";
import type { EfficiencyEntry } from "@/hooks/useOrgStrategicMetrics";

interface OrgEfficiencyCardProps {
  efficiency: EfficiencyEntry[];
  isAgency: boolean;
}

export function OrgEfficiencyCard({ efficiency, isAgency }: OrgEfficiencyCardProps) {
  if (efficiency.length === 0) return null;

  return (
    <Card>
      <CardHeaderWithTooltip
        title="Eficiência Operacional"
        tooltip="Métricas de unit economics por conta. CAC = Investimento ÷ Pedidos pagos. CPS = Investimento ÷ Sessões. LTV/CAC = Receita média lifetime do cliente ÷ CAC (ideal > 3x). Margem Mídia = % do faturamento investido em mídia (quanto menor, mais eficiente)."
        icon={<Activity className="h-5 w-5 text-primary" />}
        className="pb-2"
      />
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b">
                <th className="text-left font-medium text-muted-foreground pb-2 pr-2">{isAgency ? "Cliente" : "Loja"}</th>
                <th className="text-right font-medium text-muted-foreground pb-2 px-2">CAC</th>
                <th className="text-right font-medium text-muted-foreground pb-2 px-2">CPS</th>
                <th className="text-right font-medium text-muted-foreground pb-2 px-2">LTV/CAC</th>
                <th className="text-right font-medium text-muted-foreground pb-2 pl-2">Margem Mídia</th>
              </tr>
            </thead>
            <tbody>
              {efficiency.slice(0, 8).map((entry) => (
                <tr key={entry.accountId} className="border-b border-border/50">
                  <td className="py-2 pr-2 truncate max-w-[120px]" title={entry.accountName}>
                    {entry.accountName}
                  </td>
                  <td className="py-2 px-2 text-right tabular-nums">
                    {entry.cac !== null ? formatCurrency(entry.cac) : "—"}
                  </td>
                  <td className="py-2 px-2 text-right tabular-nums">
                    {entry.cps !== null ? formatCurrency(entry.cps) : "—"}
                  </td>
                  <td className="py-2 px-2 text-right tabular-nums">
                    {entry.ltvCacRatio !== null ? (
                      <span className={cn(
                        "font-medium",
                        entry.ltvCacRatio >= 3 ? "text-emerald-500" : entry.ltvCacRatio >= 1.5 ? "text-amber-500" : "text-red-500"
                      )}>
                        {entry.ltvCacRatio.toFixed(2)}x
                      </span>
                    ) : "—"}
                  </td>
                  <td className="py-2 pl-2 text-right tabular-nums">
                    {entry.margin !== null ? (
                      <span className={cn(
                        "font-medium",
                        entry.margin <= 15 ? "text-emerald-500" : entry.margin <= 30 ? "text-amber-500" : "text-red-500"
                      )}>
                        {entry.margin.toFixed(1)}%
                      </span>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {efficiency.some((e) => e.ltvCacRatio === null && e.cac !== null) && (
            <p className="text-[10px] text-muted-foreground mt-3">
              💡 LTV/CAC aparece como "—" para contas sem dados de clientes. Sincronize pedidos e atualize o RFV em Clientes para calcular o LTV.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}