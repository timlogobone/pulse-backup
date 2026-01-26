import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ArrowUpDown, ArrowUp, ArrowDown, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { CityItem } from "@/hooks/useSalesAnalysis";
import { VariationBadge } from "@/components/shared/VariationBadge";

interface SalesCityTableProps {
  byCity: CityItem[];
  compByCity?: Map<string, number>;
  isLoading: boolean;
}

type SortDirection = "asc" | "desc" | null;
type SortKey = "city" | "orders" | "pctTotal" | "variation";

const ITEMS_PER_PAGE = 20;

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

export function SalesCityTable({ byCity, compByCity, isLoading }: SalesCityTableProps) {
  const [currentPage, setCurrentPage] = useState(1);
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

  // Filter and sort data
  const filteredData = useMemo(() => {
    let data = byCity.map(c => {
      const compOrders = compByCity?.get(c.city) || 0;
      return {
        ...c,
        pctTotal: 0, // Will be calculated after total is known
        variation: compOrders > 0 ? ((c.orders - compOrders) / compOrders) * 100 : null,
        compOrders
      };
    });
    
    if (search) {
      const searchLower = search.toLowerCase();
      data = data.filter(c => c.city.toLowerCase().includes(searchLower));
    }
    
    // Calculate total and percentages
    const total = data.reduce((acc, c) => acc + c.orders, 0);
    data = data.map(c => ({
      ...c,
      pctTotal: total > 0 ? (c.orders / total) * 100 : 0
    }));
    
    if (sortKey && sortDir) {
      data.sort((a, b) => {
        let aVal: any, bVal: any;
        if (sortKey === "city") {
          aVal = a.city;
          bVal = b.city;
        } else if (sortKey === "orders") {
          aVal = a.orders;
          bVal = b.orders;
        } else if (sortKey === "pctTotal") {
          aVal = a.pctTotal;
          bVal = b.pctTotal;
        } else if (sortKey === "variation") {
          aVal = a.variation ?? -Infinity;
          bVal = b.variation ?? -Infinity;
        }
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
  }, [byCity, compByCity, search, sortKey, sortDir]);

  // Reset page when search changes
  React.useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const totalPages = Math.ceil(filteredData.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedData = filteredData.slice(startIndex, endIndex);

  // Calculate total from filtered data
  const totalOrders = useMemo(() => {
    return filteredData.reduce((acc, c) => acc + c.orders, 0);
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
          <div className="flex items-center gap-3">
            <CardTitle className="text-base font-medium">Vendas por cidade</CardTitle>
            <span className="text-xs text-muted-foreground">
              {filteredData.length} cidades
            </span>
          </div>
          <div className="relative w-48">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Buscar cidade..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 pl-7 text-xs bg-background"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto max-h-[350px] overflow-y-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-card z-10">
              <TableRow className="border-border/50 hover:bg-transparent">
                <TableHead 
                  className="text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("city")}
                >
                  <div className="flex items-center">
                    Cidade
                    <SortIcon direction={sortKey === "city" ? sortDir : null} />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("orders")}
                >
                  <div className="flex items-center justify-end">
                    Qtd de Pedidos (Pagos)
                    <SortIcon direction={sortKey === "orders" ? sortDir : null} />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("pctTotal")}
                >
                  <div className="flex items-center justify-end">
                    % Total
                    <SortIcon direction={sortKey === "pctTotal" ? sortDir : null} />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("variation")}
                >
                  <div className="flex items-center justify-end">
                    Variação
                    <SortIcon direction={sortKey === "variation" ? sortDir : null} />
                  </div>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                    {search ? "Nenhuma cidade encontrada" : "Sem dados disponíveis"}
                  </TableCell>
                </TableRow>
              ) : (
                <>
                  {paginatedData.map((city, index) => (
                    <TableRow key={index} className="border-border/50">
                      <TableCell className="text-sm font-medium">{city.city}</TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatNumber(city.orders)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums text-muted-foreground">
                        {city.pctTotal.toFixed(1)}%
                      </TableCell>
                      <TableCell className="text-sm text-right">
                        <VariationBadge current={city.orders} previous={city.compOrders} />
                      </TableCell>
                    </TableRow>
                  ))}
                </>
              )}
            </TableBody>
          </Table>
        </div>
        
        {/* Pagination + Total */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-border/50">
          <div className="text-xs text-muted-foreground">
            Total: <span className="font-semibold">{formatNumber(totalOrders)} pedidos</span>
          </div>
          
          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-xs text-muted-foreground">
                {currentPage} de {totalPages}
              </span>
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
