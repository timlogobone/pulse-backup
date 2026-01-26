import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { ArrowUpDown, ArrowUp, ArrowDown, Search } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { DailyTableData } from "@/hooks/useSalesAnalysis";

interface SalesDailyTableProps {
  dailyTableData: DailyTableData[];
  isLoading: boolean;
}

type SortDirection = "asc" | "desc" | null;
type SortKey = "date" | "paidOrders" | "itemsRevenue" | "billedRevenue" | "shippingValue" | "capturedRevenue" | "createdOrders";

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(value);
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

export function SalesDailyTable({ dailyTableData, isLoading }: SalesDailyTableProps) {
  const [search, setSearch] = useState("");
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

  const filteredData = useMemo(() => {
    let data = [...dailyTableData];
    
    if (search) {
      const searchLower = search.toLowerCase();
      data = data.filter(d => {
        const formattedDate = format(parseISO(d.date), "dd/MM/yyyy", { locale: ptBR });
        return formattedDate.includes(searchLower) || d.date.includes(searchLower);
      });
    }
    
    if (sortKey && sortDir) {
      data.sort((a, b) => {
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
    
    return data;
  }, [dailyTableData, search, sortKey, sortDir]);

  // Calculate totals from filtered data
  const totals = useMemo(() => {
    return filteredData.reduce(
      (acc, d) => ({
        paidOrders: acc.paidOrders + d.paidOrders,
        itemsRevenue: acc.itemsRevenue + d.itemsRevenue,
        billedRevenue: acc.billedRevenue + d.billedRevenue,
        shippingValue: acc.shippingValue + d.shippingValue,
        capturedRevenue: acc.capturedRevenue + d.capturedRevenue,
        createdOrders: acc.createdOrders + d.createdOrders,
      }),
      { paidOrders: 0, itemsRevenue: 0, billedRevenue: 0, shippingValue: 0, capturedRevenue: 0, createdOrders: 0 }
    );
  }, [filteredData]);

  if (isLoading) {
    return (
      <Card className="bg-card/50">
        <CardHeader className="pb-2">
          <Skeleton className="h-5 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[400px] w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-4">
          <CardTitle className="text-base font-medium">Vendas por dia</CardTitle>
          <div className="relative w-48">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Buscar data..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 pl-7 text-xs bg-background"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-card z-10">
              <TableRow className="border-border/50 hover:bg-transparent">
                <TableHead 
                  className="text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("date")}
                >
                  <div className="flex items-center">
                    Data
                    <SortIcon direction={sortKey === "date" ? sortDir : null} />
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
                  onClick={() => handleSort("itemsRevenue")}
                >
                  <div className="flex items-center justify-end">
                    Lucro Bruto (Pagos)
                    <SortIcon direction={sortKey === "itemsRevenue" ? sortDir : null} />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("billedRevenue")}
                >
                  <div className="flex items-center justify-end">
                    Faturamento (Pagos)
                    <SortIcon direction={sortKey === "billedRevenue" ? sortDir : null} />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("shippingValue")}
                >
                  <div className="flex items-center justify-end">
                    Valor de Frete
                    <SortIcon direction={sortKey === "shippingValue" ? sortDir : null} />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("capturedRevenue")}
                >
                  <div className="flex items-center justify-end">
                    Receita Captada
                    <SortIcon direction={sortKey === "capturedRevenue" ? sortDir : null} />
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
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    {search ? "Nenhuma data encontrada" : "Sem dados disponíveis"}
                  </TableCell>
                </TableRow>
              ) : (
                <>
                  {filteredData.map((day, index) => (
                    <TableRow key={index} className="border-border/50">
                      <TableCell className="text-sm font-medium">
                        {format(parseISO(day.date), "dd/MM/yyyy", { locale: ptBR })}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatNumber(day.paidOrders)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatCurrency(day.itemsRevenue)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatCurrency(day.billedRevenue)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatCurrency(day.shippingValue)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatCurrency(day.capturedRevenue)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatNumber(day.createdOrders)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {/* Totals row */}
                  <TableRow className="border-border/50 bg-muted/30 font-medium sticky bottom-0">
                    <TableCell className="text-sm font-semibold">Totais</TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatNumber(totals.paidOrders)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatCurrency(totals.itemsRevenue)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatCurrency(totals.billedRevenue)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatCurrency(totals.shippingValue)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatCurrency(totals.capturedRevenue)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatNumber(totals.createdOrders)}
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
