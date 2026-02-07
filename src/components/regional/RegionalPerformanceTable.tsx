import React, { useState, useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowUpDown, ChevronRight, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { RegionalPerformanceData, REGION_NAMES, BrazilianRegion } from "@/hooks/useRegionalAdsPerformance";

interface RegionalPerformanceTableProps {
  data: RegionalPerformanceData[];
  searchQuery: string;
  onStateClick: (state: RegionalPerformanceData) => void;
  showDetails: boolean;
  onToggleDetails: () => void;
}

type SortField = "state" | "revenue" | "orders" | "estimatedSpend" | "roas" | "marginPct" | "cac" | "cpa" | "newCustomers" | "avgTicket" | "sessions" | "spendMeta" | "spendGoogle";
type SortDirection = "asc" | "desc";

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

// Margem = investimento / vendas (quanto menor, melhor)
function getMarginBadgeVariant(margin: number): "default" | "secondary" | "destructive" {
  if (margin <= 10) return "default"; // Green - eficiente
  if (margin <= 25) return "secondary"; // Yellow - atenção
  return "destructive"; // Red - crítico
}

function getMarginColor(margin: number): string {
  if (margin <= 10) return "text-emerald-400";
  if (margin <= 25) return "text-yellow-400";
  return "text-red-400";
}

export function RegionalPerformanceTable({
  data,
  searchQuery,
  onStateClick,
  showDetails,
  onToggleDetails,
}: RegionalPerformanceTableProps) {
  const [sortField, setSortField] = useState<SortField>("revenue");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  const filteredAndSortedData = useMemo(() => {
    let result = [...data];

    // Filter by search
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (item) =>
          item.state.toLowerCase().includes(query) ||
          item.stateName.toLowerCase().includes(query) ||
          REGION_NAMES[item.region].toLowerCase().includes(query)
      );
    }

    // Sort
    result.sort((a, b) => {
      let aVal: number | string = a[sortField];
      let bVal: number | string = b[sortField];

      if (sortField === "state") {
        return sortDirection === "asc"
          ? (aVal as string).localeCompare(bVal as string)
          : (bVal as string).localeCompare(aVal as string);
      }

      return sortDirection === "asc"
        ? (aVal as number) - (bVal as number)
        : (bVal as number) - (aVal as number);
    });

    return result;
  }, [data, searchQuery, sortField, sortDirection]);

  // Calculate totals
  const totals = useMemo(() => {
    const totalRevenue = filteredAndSortedData.reduce((acc, s) => acc + s.revenue, 0);
    const totalOrders = filteredAndSortedData.reduce((acc, s) => acc + s.orders, 0);
    const totalSpend = filteredAndSortedData.reduce((acc, s) => acc + s.estimatedSpend, 0);
    const totalSpendMeta = filteredAndSortedData.reduce((acc, s) => acc + s.spendMeta, 0);
    const totalSpendGoogle = filteredAndSortedData.reduce((acc, s) => acc + s.spendGoogle, 0);
    const totalSpendTiktok = filteredAndSortedData.reduce((acc, s) => acc + s.spendTiktok, 0);
    const totalNewCustomers = filteredAndSortedData.reduce((acc, s) => acc + s.newCustomers, 0);
    const totalSessions = filteredAndSortedData.reduce((acc, s) => acc + s.sessions, 0);
    const avgRoas = totalSpend > 0 ? totalRevenue / totalSpend : 0;
    // Margem = investimento / vendas (quanto % o investimento representa do faturamento)
    const avgMargin = totalRevenue > 0 ? (totalSpend / totalRevenue) * 100 : 0;
    const avgCac = totalNewCustomers > 0 ? totalSpend / totalNewCustomers : 0;
    const avgCpa = totalOrders > 0 ? totalSpend / totalOrders : 0;
    const avgTicket = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    return {
      totalRevenue,
      totalOrders,
      totalSpend,
      totalSpendMeta,
      totalSpendGoogle,
      totalSpendTiktok,
      totalNewCustomers,
      totalSessions,
      avgRoas,
      avgMargin,
      avgCac,
      avgCpa,
      avgTicket,
    };
  }, [filteredAndSortedData]);

  const SortButton = ({ field, children }: { field: SortField; children: React.ReactNode }) => (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-3 h-8 data-[state=open]:bg-accent"
      onClick={() => handleSort(field)}
    >
      {children}
      <ArrowUpDown className="ml-2 h-4 w-4" />
    </Button>
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Mostrando {filteredAndSortedData.length} resultado{filteredAndSortedData.length !== 1 ? "s" : ""}
        </p>
        <Button variant="outline" size="sm" onClick={onToggleDetails}>
          {showDetails ? (
            <>
              <EyeOff className="h-4 w-4 mr-2" />
              Ocultar detalhes
            </>
          ) : (
            <>
              <Eye className="h-4 w-4 mr-2" />
              Ver mais detalhes
            </>
          )}
        </Button>
      </div>
      
      <div className="rounded-md border border-border overflow-hidden overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead className="w-[100px]">
                <SortButton field="state">UF</SortButton>
              </TableHead>
              <TableHead>
                <SortButton field="revenue">Vendas (R$)</SortButton>
              </TableHead>
              <TableHead>
                <SortButton field="orders">Compras</SortButton>
              </TableHead>
              {showDetails && (
                <>
                  <TableHead>
                    <SortButton field="spendMeta">Meta (R$)</SortButton>
                  </TableHead>
                  <TableHead>
                    <SortButton field="spendGoogle">Google (R$)</SortButton>
                  </TableHead>
                </>
              )}
              <TableHead>
                <SortButton field="estimatedSpend">Invest. Total (R$)</SortButton>
              </TableHead>
              <TableHead>
                <SortButton field="roas">ROAS</SortButton>
              </TableHead>
              {showDetails && (
                <>
                  <TableHead>
                    <SortButton field="avgTicket">Ticket Médio</SortButton>
                  </TableHead>
                  <TableHead>
                    <SortButton field="sessions">Sessões</SortButton>
                  </TableHead>
                </>
              )}
              <TableHead>
                <SortButton field="marginPct">Margem</SortButton>
              </TableHead>
              <TableHead>
                <SortButton field="newCustomers">Novos</SortButton>
              </TableHead>
              <TableHead>
                <SortButton field="cac">CAC</SortButton>
              </TableHead>
              <TableHead>
                <SortButton field="cpa">CPA</SortButton>
              </TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAndSortedData.map((item) => (
              <TableRow
                key={item.state}
                className="cursor-pointer hover:bg-muted/50"
                onClick={() => onStateClick(item)}
              >
                <TableCell className="font-medium">
                  <div className="flex flex-col">
                    <span className="font-bold">{item.state}</span>
                    <span className="text-xs text-muted-foreground">
                      {REGION_NAMES[item.region]}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="font-medium tabular-nums">
                  {formatCurrency(item.revenue)}
                </TableCell>
                <TableCell className="tabular-nums">{item.orders}</TableCell>
                {showDetails && (
                  <>
                    <TableCell className="tabular-nums">
                      {formatCurrency(item.spendMeta)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatCurrency(item.spendGoogle)}
                    </TableCell>
                  </>
                )}
                <TableCell className="tabular-nums">{formatCurrency(item.estimatedSpend)}</TableCell>
                <TableCell>
                  <span className={cn(
                    "font-medium tabular-nums",
                    item.roas >= 3 ? "text-emerald-400" : item.roas >= 2 ? "text-yellow-400" : "text-red-400"
                  )}>
                    {item.roas.toFixed(2)}x
                  </span>
                </TableCell>
                {showDetails && (
                  <>
                    <TableCell className="tabular-nums">
                      {formatCurrency(item.avgTicket)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {item.sessions.toLocaleString("pt-BR")}
                    </TableCell>
                  </>
                )}
                <TableCell>
                  <Badge
                    variant={getMarginBadgeVariant(item.marginPct)}
                    className={cn(
                      "font-medium tabular-nums",
                      getMarginBadgeVariant(item.marginPct) === "default" && "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
                      getMarginBadgeVariant(item.marginPct) === "secondary" && "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
                      getMarginBadgeVariant(item.marginPct) === "destructive" && "bg-red-500/20 text-red-400 border-red-500/30"
                    )}
                  >
                    {item.marginPct.toFixed(1)}%
                  </Badge>
                </TableCell>
                <TableCell className="tabular-nums">{item.newCustomers}</TableCell>
                <TableCell className="tabular-nums">
                  {item.cac > 0 ? formatCurrency(item.cac) : "-"}
                </TableCell>
                <TableCell className="tabular-nums">
                  {item.cpa > 0 ? formatCurrency(item.cpa) : "-"}
                </TableCell>
                <TableCell>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow className="bg-muted/50 font-medium">
              <TableCell>TOTAL</TableCell>
              <TableCell className="font-bold tabular-nums">{formatCurrency(totals.totalRevenue)}</TableCell>
              <TableCell className="tabular-nums">{totals.totalOrders}</TableCell>
              {showDetails && (
                <>
                  <TableCell className="tabular-nums">{formatCurrency(totals.totalSpendMeta)}</TableCell>
                  <TableCell className="tabular-nums">{formatCurrency(totals.totalSpendGoogle)}</TableCell>
                </>
              )}
              <TableCell className="tabular-nums">{formatCurrency(totals.totalSpend)}</TableCell>
              <TableCell>
                <span className={cn(
                  "font-medium tabular-nums",
                  totals.avgRoas >= 3 ? "text-emerald-400" : totals.avgRoas >= 2 ? "text-yellow-400" : "text-red-400"
                )}>
                  {totals.avgRoas.toFixed(2)}x
                </span>
              </TableCell>
              {showDetails && (
                <>
                  <TableCell className="tabular-nums">{formatCurrency(totals.avgTicket)}</TableCell>
                  <TableCell className="tabular-nums">{totals.totalSessions.toLocaleString("pt-BR")}</TableCell>
                </>
              )}
              <TableCell>
                <span className={getMarginColor(totals.avgMargin)}>
                  {totals.avgMargin.toFixed(1)}%
                </span>
              </TableCell>
              <TableCell className="tabular-nums">{totals.totalNewCustomers}</TableCell>
              <TableCell className="tabular-nums">
                {totals.avgCac > 0 ? formatCurrency(totals.avgCac) : "-"}
              </TableCell>
              <TableCell className="tabular-nums">
                {totals.avgCpa > 0 ? formatCurrency(totals.avgCpa) : "-"}
              </TableCell>
              <TableCell></TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>
    </div>
  );
}
