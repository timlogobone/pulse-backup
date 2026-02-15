import React from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Tooltip, TooltipContent, TooltipTrigger, TooltipProvider,
} from "@/components/ui/tooltip";
import { VariationBadge } from "@/components/shared/VariationBadge";
import { ChevronRight, Wifi, WifiOff, AlertCircle, Info } from "lucide-react";
import { Link } from "react-router-dom";
import { formatCurrency, formatNumber } from "@/lib/constants";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import type { AccountRanking, RiskStatus } from "@/hooks/useOrgAccountsRanking";

interface OrgRankingTableProps {
  accounts: AccountRanking[];
  isAgency: boolean;
  isLoading: boolean;
  periodLabel: string;
}

const riskConfig: Record<RiskStatus, { label: string; className: string }> = {
  healthy: { label: "Saudável", className: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" },
  warning: { label: "Atenção", className: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20" },
  critical: { label: "Crítico", className: "bg-red-500/10 text-red-600 border-red-500/20" },
};

const columnTooltips: Record<string, string> = {
  revenue: "Receita faturada (pedidos pagos) no período selecionado.",
  delta: "Variação percentual da receita comparada ao período anterior equivalente.",
  spend: "Total investido em mídia paga (Meta + Google + TikTok).",
  roas: "Return on Ad Spend: Receita ÷ Investimento. Acima de 3x é saudável.",
  orders: "Pedidos pagos (faturados) no período.",
  ticket: "Ticket médio: Receita ÷ Pedidos.",
  risk: "Score de risco baseado em: queda de receita (>20%), ROAS abaixo de 1x, e sincronização desatualizada (>24h).",
  integration: "Status da integração: última sincronização e erros recentes.",
};

function ColumnHeader({ label, tooltipKey }: { label: string; tooltipKey: string }) {
  return (
    <div className="flex items-center gap-1 justify-end">
      <span>{label}</span>
      <Tooltip>
        <TooltipTrigger>
          <Info className="h-3 w-3 text-muted-foreground" />
        </TooltipTrigger>
        <TooltipContent className="max-w-[220px] text-xs">
          {columnTooltips[tooltipKey]}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

export function OrgRankingTable({ accounts, isAgency, isLoading, periodLabel }: OrgRankingTableProps) {
  const navigate = useNavigate();

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base">
            Ranking — {isAgency ? "Clientes" : "Lojas"} ({periodLabel})
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-0.5">
            Ordenado por receita. Clique em uma linha para abrir os detalhes da conta.
          </p>
        </div>
        <Button variant="ghost" size="sm" asChild>
          <Link to="/org/accounts">
            Ver {isAgency ? "todos" : "todas"}
            <ChevronRight className="ml-1 h-4 w-4" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <TooltipProvider>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-6">{isAgency ? "Cliente" : "Loja"}</TableHead>
                    <TableHead className="text-right"><ColumnHeader label="Receita" tooltipKey="revenue" /></TableHead>
                    <TableHead className="text-right"><ColumnHeader label="Δ%" tooltipKey="delta" /></TableHead>
                    <TableHead className="text-right"><ColumnHeader label="Investimento" tooltipKey="spend" /></TableHead>
                    <TableHead className="text-right"><ColumnHeader label="ROAS" tooltipKey="roas" /></TableHead>
                    <TableHead className="text-right"><ColumnHeader label="Pedidos" tooltipKey="orders" /></TableHead>
                    <TableHead className="text-right"><ColumnHeader label="Ticket" tooltipKey="ticket" /></TableHead>
                    <TableHead className="text-center">
                      <div className="flex items-center gap-1 justify-center">
                        Risco
                        <Tooltip>
                          <TooltipTrigger><Info className="h-3 w-3 text-muted-foreground" /></TooltipTrigger>
                          <TooltipContent className="max-w-[220px] text-xs">{columnTooltips.risk}</TooltipContent>
                        </Tooltip>
                      </div>
                    </TableHead>
                    <TableHead className="text-center">
                      <div className="flex items-center gap-1 justify-center">
                        Integração
                        <Tooltip>
                          <TooltipTrigger><Info className="h-3 w-3 text-muted-foreground" /></TooltipTrigger>
                          <TooltipContent className="max-w-[220px] text-xs">{columnTooltips.integration}</TooltipContent>
                        </Tooltip>
                      </div>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {accounts.map((acc) => (
                    <TableRow
                      key={acc.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => navigate(`/account/${acc.id}/overview`)}
                    >
                      <TableCell className="pl-6 font-medium">
                        <div className="flex flex-col">
                          <span className="truncate max-w-[200px]">{acc.name}</span>
                          {acc.platform && (
                            <span className="text-xs text-muted-foreground">{acc.platform}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatCurrency(acc.revenue)}</TableCell>
                      <TableCell className="text-right">
                        <VariationBadge current={acc.revenue} previous={acc.prevRevenue} />
                        {acc.prevOrders > 0 && acc.revenueChange !== null && Math.abs(acc.revenueChange) > 5 && (() => {
                          const oChg = ((acc.orders - acc.prevOrders) / acc.prevOrders) * 100;
                          const tChg = acc.prevTicket > 0 ? ((acc.ticket - acc.prevTicket) / acc.prevTicket) * 100 : 0;
                          const d = Math.abs(oChg) > Math.abs(tChg) ? { l: "📦", v: oChg } : { l: "🎫", v: tChg };
                          return <span className={cn("text-[10px] block mt-0.5", d.v >= 0 ? "text-emerald-500" : "text-red-500")}>{d.l} {d.v >= 0 ? "+" : ""}{d.v.toFixed(0)}%</span>;
                        })()}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatCurrency(acc.spend)}</TableCell>
                      <TableCell className="text-right tabular-nums font-medium">{acc.roas.toFixed(2)}x</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(acc.orders)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatCurrency(acc.ticket)}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className={cn("text-[10px]", riskConfig[acc.riskStatus].className)}>
                          {riskConfig[acc.riskStatus].label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        {acc.hasIntegration ? (
                          <div className="flex items-center justify-center gap-1">
                            {acc.lastError ? (
                              <Tooltip>
                                <TooltipTrigger>
                                  <AlertCircle className="h-3.5 w-3.5 text-destructive" />
                                </TooltipTrigger>
                                <TooltipContent className="max-w-[250px] text-xs">{acc.lastError}</TooltipContent>
                              </Tooltip>
                            ) : (
                              <Wifi className="h-3.5 w-3.5 text-emerald-500" />
                            )}
                            {acc.lastSyncAt && (
                              <span className="text-[10px] text-muted-foreground">
                                {formatDistanceToNow(new Date(acc.lastSyncAt), { addSuffix: true, locale: ptBR })}
                              </span>
                            )}
                          </div>
                        ) : (
                          <WifiOff className="h-3.5 w-3.5 text-muted-foreground mx-auto" />
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TooltipProvider>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
