import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Info } from "lucide-react";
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
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          Eficiência Operacional
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger><Info className="h-3.5 w-3.5 text-muted-foreground" /></TooltipTrigger>
              <TooltipContent className="max-w-xs text-xs">
                <p><strong>CAC</strong>: Custo de aquisição (Investimento ÷ Pedidos).</p>
                <p><strong>LTV/CAC</strong>: Retorno do investimento por cliente (LTV médio ÷ CAC). Acima de 3x é ideal.</p>
                <p><strong>Margem</strong>: (Receita − Investimento) ÷ Receita.</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b">
                <th className="text-left font-medium text-muted-foreground pb-2 pr-2">{isAgency ? "Cliente" : "Loja"}</th>
                <th className="text-right font-medium text-muted-foreground pb-2 px-2">CAC</th>
                <th className="text-right font-medium text-muted-foreground pb-2 px-2">LTV/CAC</th>
                <th className="text-right font-medium text-muted-foreground pb-2 pl-2">Margem</th>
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
                    {entry.ltvCacRatio !== null ? (
                      <span className={cn(
                        "font-medium",
                        entry.ltvCacRatio >= 3 ? "text-emerald-500" : entry.ltvCacRatio >= 1.5 ? "text-amber-500" : "text-red-500"
                      )}>
                        {entry.ltvCacRatio.toFixed(1)}x
                      </span>
                    ) : "—"}
                  </td>
                  <td className="py-2 pl-2 text-right tabular-nums">
                    {entry.margin !== null ? (
                      <span className={cn(
                        "font-medium",
                        entry.margin >= 50 ? "text-emerald-500" : entry.margin >= 20 ? "text-amber-500" : "text-red-500"
                      )}>
                        {entry.margin.toFixed(1)}%
                      </span>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
