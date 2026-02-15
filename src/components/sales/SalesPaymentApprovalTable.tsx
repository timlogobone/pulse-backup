import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";

export interface PaymentApprovalItem {
  paymentMethod: string;
  approvalRateValue: number;
  approvalRateOrders: number;
  paidOrders: number;
  createdOrders: number;
  paidValue: number;
  createdValue: number;
}

interface SalesPaymentApprovalTableProps {
  data: PaymentApprovalItem[];
  isLoading: boolean;
}

type SortDirection = "asc" | "desc" | null;
type SortKey = "paymentMethod" | "approvalRateValue" | "approvalRateOrders" | "paidOrders" | "createdOrders";

const formatPercent = (value: number) => {
  if (isNaN(value) || !isFinite(value)) return "0.00%";
  return `${value.toFixed(2)}%`;
};

const formatNumber = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 0,
  }).format(value);
};

function SortIcon({ direction }: { direction: SortDirection }) {
  if (direction === "asc") return <ArrowUp className="h-3 w-3 ml-1" />;
  if (direction === "desc") return <ArrowDown className="h-3 w-3 ml-1" />;
  return <ArrowUpDown className="h-3 w-3 ml-1 opacity-50" />;
}

export function SalesPaymentApprovalTable({
  data,
  isLoading,
}: SalesPaymentApprovalTableProps) {
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDirection>(null);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      if (sortDir === "asc") setSortDir("desc");
      else if (sortDir === "desc") { setSortKey(null); setSortDir(null); }
      else setSortDir("asc");
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const sortedData = useMemo(() => {
    let sorted = [...data];
    
    if (sortKey && sortDir) {
      sorted.sort((a, b) => {
        const aVal = a[sortKey];
        const bVal = b[sortKey];
        if (typeof aVal === "string") {
          return sortDir === "asc" 
            ? aVal.localeCompare(bVal as string) 
            : (bVal as string).localeCompare(aVal);
        }
        return sortDir === "asc" 
          ? (aVal as number) - (bVal as number) 
          : (bVal as number) - (aVal as number);
      });
    }
    
    return sorted;
  }, [data, sortKey, sortDir]);

  // Calculate totals
  const totals = useMemo(() => {
    const totalPaidOrders = data.reduce((sum, d) => sum + d.paidOrders, 0);
    const totalCreatedOrders = data.reduce((sum, d) => sum + d.createdOrders, 0);
    const totalPaidValue = data.reduce((sum, d) => sum + d.paidValue, 0);
    const totalCreatedValue = data.reduce((sum, d) => sum + d.createdValue, 0);
    
    return {
      approvalRateValue: totalCreatedValue > 0 ? (totalPaidValue / totalCreatedValue) * 100 : 0,
      approvalRateOrders: totalCreatedOrders > 0 ? (totalPaidOrders / totalCreatedOrders) * 100 : 0,
      paidOrders: totalPaidOrders,
      createdOrders: totalCreatedOrders,
      totalPaidValue,
    };
  }, [data]);

  if (isLoading) {
    return (
      <Card className="bg-card/50">
        <CardHeader className="pb-2">
          <Skeleton className="h-5 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[250px] w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">Pedidos x Meio de Pagamento</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border/50 hover:bg-transparent">
                <TableHead 
                  className="text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("paymentMethod")}
                >
                  <div className="flex items-center">
                    Método de Pagamento
                    <SortIcon direction={sortKey === "paymentMethod" ? sortDir : null} />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("approvalRateValue")}
                >
                  <div className="flex items-center justify-end">
                    Taxa de Pgto (Faturamento)
                    <SortIcon direction={sortKey === "approvalRateValue" ? sortDir : null} />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("approvalRateOrders")}
                >
                  <div className="flex items-center justify-end">
                    Taxa de Pgto (Pedidos)
                    <SortIcon direction={sortKey === "approvalRateOrders" ? sortDir : null} />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("paidOrders")}
                >
                  <div className="flex items-center justify-end">
                    Qtd Pedidos (Pagos)
                    <SortIcon direction={sortKey === "paidOrders" ? sortDir : null} />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("createdOrders")}
                >
                  <div className="flex items-center justify-end">
                    Qtd Pedidos (Criados)
                    <SortIcon direction={sortKey === "createdOrders" ? sortDir : null} />
                  </div>
                </TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground text-right">
                  % Faturamento
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    Sem dados disponíveis
                  </TableCell>
                </TableRow>
              ) : (
                <>
                  {sortedData.map((item, index) => {
                    const revSharePct = totals.totalPaidValue > 0 ? (item.paidValue / totals.totalPaidValue) * 100 : 0;
                    return (
                      <TableRow key={index} className="border-border/50">
                        <TableCell className="text-sm font-medium">{item.paymentMethod}</TableCell>
                        <TableCell className="text-sm text-right tabular-nums">
                          {formatPercent(item.approvalRateValue)}
                        </TableCell>
                        <TableCell className="text-sm text-right tabular-nums">
                          {formatPercent(item.approvalRateOrders)}
                        </TableCell>
                        <TableCell className="text-sm text-right tabular-nums">
                          {formatNumber(item.paidOrders)}
                        </TableCell>
                        <TableCell className="text-sm text-right tabular-nums">
                          {formatNumber(item.createdOrders)}
                        </TableCell>
                        <TableCell className="text-sm text-right tabular-nums">
                          {formatPercent(revSharePct)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {/* Totals row */}
                  <TableRow className="border-border/50 bg-muted/30 font-medium">
                    <TableCell className="text-sm font-semibold">Totais</TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatPercent(totals.approvalRateValue)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatPercent(totals.approvalRateOrders)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatNumber(totals.paidOrders)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatNumber(totals.createdOrders)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      100,00%
                    </TableCell>
                  </TableRow>
                </>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
