import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { ArrowUpDown, ArrowUp, ArrowDown, Search } from "lucide-react";
import { CategoryItem } from "@/hooks/useSalesAnalysis";
import { VariationBadge } from "@/components/shared/VariationBadge";

interface SalesCategoryTableProps {
  categoryTable: CategoryItem[];
  compByCategory?: Map<string, number>;
  isLoading: boolean;
}

type SortDirection = "asc" | "desc" | null;
type SortKey = "category" | "revenue" | "pctTotal" | "variation";

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(value);
};

function SortIcon({ direction }: { direction: SortDirection }) {
  if (direction === "asc") return <ArrowUp className="h-3 w-3 ml-1" />;
  if (direction === "desc") return <ArrowDown className="h-3 w-3 ml-1" />;
  return <ArrowUpDown className="h-3 w-3 ml-1 opacity-50" />;
}

export function SalesCategoryTable({ categoryTable, compByCategory, isLoading }: SalesCategoryTableProps) {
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
    let data = categoryTable.map(c => {
      const compRevenue = compByCategory?.get(c.category) || 0;
      return {
        ...c,
        pctTotal: 0, // Will be calculated after total is known
        variation: compRevenue > 0 ? ((c.revenue - compRevenue) / compRevenue) * 100 : null,
        compRevenue
      };
    });
    
    if (search) {
      const searchLower = search.toLowerCase();
      data = data.filter(c => c.category.toLowerCase().includes(searchLower));
    }
    
    // Calculate total and percentages
    const total = data.reduce((acc, c) => acc + c.revenue, 0);
    data = data.map(c => ({
      ...c,
      pctTotal: total > 0 ? (c.revenue / total) * 100 : 0
    }));
    
    if (sortKey && sortDir) {
      data.sort((a, b) => {
        let aVal: any, bVal: any;
        if (sortKey === "category") {
          aVal = a.category;
          bVal = b.category;
        } else if (sortKey === "revenue") {
          aVal = a.revenue;
          bVal = b.revenue;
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
  }, [categoryTable, compByCategory, search, sortKey, sortDir]);

  // Calculate grand total from filtered data
  const grandTotal = useMemo(() => {
    return filteredData.reduce((acc, c) => acc + c.revenue, 0);
  }, [filteredData]);

  if (isLoading) {
    return (
      <Card className="bg-card/50">
        <CardHeader className="pb-2">
          <Skeleton className="h-5 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[350px] w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-4">
          <CardTitle className="text-base font-medium">Faturamento por categoria</CardTitle>
          <div className="relative w-48">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Buscar categoria..."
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
                  onClick={() => handleSort("category")}
                >
                  <div className="flex items-center">
                    Categoria do Produto
                    <SortIcon direction={sortKey === "category" ? sortDir : null} />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("revenue")}
                >
                  <div className="flex items-center justify-end">
                    Lucro Bruto (Pagos)
                    <SortIcon direction={sortKey === "revenue" ? sortDir : null} />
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
              {filteredData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                    {search ? "Nenhuma categoria encontrada" : "Sem dados disponíveis"}
                  </TableCell>
                </TableRow>
              ) : (
                <>
                  {filteredData.map((category, index) => (
                    <TableRow key={index} className="border-border/50">
                      <TableCell className="text-sm font-medium">{category.category}</TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatCurrency(category.revenue)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums text-muted-foreground">
                        {category.pctTotal.toFixed(1)}%
                      </TableCell>
                      <TableCell className="text-sm text-right">
                        <VariationBadge current={category.revenue} previous={category.compRevenue} />
                      </TableCell>
                    </TableRow>
                  ))}
                  {/* Totals row */}
                  <TableRow className="border-border/50 bg-muted/30 font-medium sticky bottom-0">
                    <TableCell className="text-sm font-semibold">Totais</TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatCurrency(grandTotal)}
                    </TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      100%
                    </TableCell>
                    <TableCell />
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
