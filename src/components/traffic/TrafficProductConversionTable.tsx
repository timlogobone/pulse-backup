import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { ProductConversionItem } from "@/hooks/useTrafficAnalysis";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, ChevronUp, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface TrafficProductConversionTableProps {
  data: ProductConversionItem[];
  isLoading: boolean;
}

type SortKey = "productName" | "pageViews" | "paidValue" | "conversionRate" | "paidOrders" | "paidProducts";
type SortDirection = "asc" | "desc";

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function TrafficProductConversionTable({ data, isLoading }: TrafficProductConversionTableProps) {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("paidValue");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const filteredData = useMemo(() => {
    let result = data.filter((item) =>
      item.productName.toLowerCase().includes(search.toLowerCase())
    );

    result.sort((a, b) => {
      const aValue = a[sortKey] ?? 0;
      const bValue = b[sortKey] ?? 0;
      
      if (typeof aValue === "string" && typeof bValue === "string") {
        return sortDirection === "asc" 
          ? aValue.localeCompare(bValue) 
          : bValue.localeCompare(aValue);
      }
      
      return sortDirection === "asc" 
        ? (aValue as number) - (bValue as number) 
        : (bValue as number) - (aValue as number);
    });

    return result;
  }, [data, search, sortKey, sortDirection]);

  const paginatedData = filteredData.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.ceil(filteredData.length / pageSize);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDirection("desc");
    }
  };

  const SortIcon = ({ column }: { column: SortKey }) => {
    if (sortKey !== column) return null;
    return sortDirection === "asc" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Taxa de Conversão por Produto</CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[400px] w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <CardTitle className="text-base">Taxa de Conversão por Produto</CardTitle>
            <CardDescription>Desempenho de vendas por produto</CardDescription>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar produto..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead 
                  className="cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("productName")}
                >
                  <div className="flex items-center gap-1">
                    Produto <SortIcon column="productName" />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-right cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("pageViews")}
                >
                  <div className="flex items-center justify-end gap-1">
                    Visualizações <SortIcon column="pageViews" />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-right cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("paidValue")}
                >
                  <div className="flex items-center justify-end gap-1">
                    Valor (Pagos) <SortIcon column="paidValue" />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-right cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("conversionRate")}
                >
                  <div className="flex items-center justify-end gap-1">
                    Taxa de Conversão <SortIcon column="conversionRate" />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-right cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("paidOrders")}
                >
                  <div className="flex items-center justify-end gap-1">
                    Pedidos (Pagos) <SortIcon column="paidOrders" />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-right cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("paidProducts")}
                >
                  <div className="flex items-center justify-end gap-1">
                    Produtos (Pagos) <SortIcon column="paidProducts" />
                  </div>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Nenhum produto encontrado.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedData.map((item, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="font-medium max-w-[200px] truncate" title={item.productName}>
                      {item.productName}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {item.pageViews !== null ? item.pageViews.toLocaleString("pt-BR") : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(item.paidValue)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {item.pageViews !== null ? `${item.conversionRate.toFixed(2)}%` : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.paidOrders.toLocaleString("pt-BR")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.paidProducts.toLocaleString("pt-BR")}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-muted-foreground">
              Mostrando {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, filteredData.length)} de {filteredData.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                className={cn(
                  "px-3 py-1 text-sm rounded-md border",
                  page === 1 ? "opacity-50 cursor-not-allowed" : "hover:bg-muted"
                )}
              >
                Anterior
              </button>
              <span className="text-sm">{page} / {totalPages}</span>
              <button
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
                className={cn(
                  "px-3 py-1 text-sm rounded-md border",
                  page === totalPages ? "opacity-50 cursor-not-allowed" : "hover:bg-muted"
                )}
              >
                Próximo
              </button>
            </div>
          </div>
        )}

        <p className="text-xs text-muted-foreground mt-4">
          * Visualizações e Taxa de Conversão requerem dados do GA4 Enhanced Ecommerce. Execute um sync do GA4 para popular essas colunas.
        </p>
      </CardContent>
    </Card>
  );
}
