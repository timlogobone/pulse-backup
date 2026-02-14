import React from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { VariationBadge } from "@/components/shared/VariationBadge";
import { ChevronRight, Wifi, WifiOff, AlertCircle } from "lucide-react";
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
}

const riskConfig: Record<RiskStatus, { label: string; className: string }> = {
  healthy: { label: "Saudável", className: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" },
  warning: { label: "Atenção", className: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20" },
  critical: { label: "Crítico", className: "bg-red-500/10 text-red-600 border-red-500/20" },
};

export function OrgRankingTable({ accounts, isAgency, isLoading }: OrgRankingTableProps) {
  const navigate = useNavigate();

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">
          Ranking — {isAgency ? "Clientes" : "Lojas"} (30 dias)
        </CardTitle>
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
                    <TableHead className="text-right">Receita</TableHead>
                    <TableHead className="text-right">Δ%</TableHead>
                    <TableHead className="text-right">Investimento</TableHead>
                    <TableHead className="text-right">ROAS</TableHead>
                    <TableHead className="text-right">Pedidos</TableHead>
                    <TableHead className="text-right">Ticket</TableHead>
                    <TableHead className="text-center">Risco</TableHead>
                    <TableHead className="text-center">Integração</TableHead>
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
                      <TableCell className="text-right tabular-nums">
                        {formatCurrency(acc.revenue)}
                      </TableCell>
                      <TableCell className="text-right">
                        <VariationBadge current={acc.revenue} previous={acc.prevRevenue} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCurrency(acc.spend)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        {acc.roas.toFixed(1)}x
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumber(acc.orders)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCurrency(acc.ticket)}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant="outline"
                          className={cn("text-[10px]", riskConfig[acc.riskStatus].className)}
                        >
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
                                <TooltipContent className="max-w-[250px] text-xs">
                                  {acc.lastError}
                                </TooltipContent>
                              </Tooltip>
                            ) : (
                              <Wifi className="h-3.5 w-3.5 text-emerald-500" />
                            )}
                            {acc.lastSyncAt && (
                              <span className="text-[10px] text-muted-foreground">
                                {formatDistanceToNow(new Date(acc.lastSyncAt), {
                                  addSuffix: true,
                                  locale: ptBR,
                                })}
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
