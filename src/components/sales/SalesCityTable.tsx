import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CityItem } from "@/hooks/useSalesAnalysis";

interface SalesCityTableProps {
  byCity: CityItem[];
  isLoading: boolean;
}

const ITEMS_PER_PAGE = 20;

const formatNumber = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 0,
  }).format(value);
};

export function SalesCityTable({ byCity, isLoading }: SalesCityTableProps) {
  const [currentPage, setCurrentPage] = useState(1);
  
  const totalPages = Math.ceil(byCity.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedData = byCity.slice(startIndex, endIndex);

  // Calculate total
  const totalOrders = React.useMemo(() => {
    return byCity.reduce((acc, c) => acc + c.orders, 0);
  }, [byCity]);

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
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-base font-medium">Vendas por cidade</CardTitle>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>{byCity.length} cidades</span>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto max-h-[350px] overflow-y-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-card z-10">
              <TableRow className="border-border/50 hover:bg-transparent">
                <TableHead className="text-xs font-medium text-muted-foreground">Cidade</TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground text-right">Qtd de Pedidos (Pagos)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={2} className="text-center text-muted-foreground py-8">
                    Sem dados disponíveis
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
