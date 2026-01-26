import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CategoryItem } from "@/hooks/useSalesAnalysis";

interface SalesCategoryTableProps {
  categoryTable: CategoryItem[];
  isLoading: boolean;
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(value);
};

export function SalesCategoryTable({ categoryTable, isLoading }: SalesCategoryTableProps) {
  // Calculate total
  const total = React.useMemo(() => {
    return categoryTable.reduce((acc, c) => acc + c.revenue, 0);
  }, [categoryTable]);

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
        <CardTitle className="text-base font-medium">Faturamento por categoria</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto max-h-[350px] overflow-y-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-card z-10">
              <TableRow className="border-border/50 hover:bg-transparent">
                <TableHead className="text-xs font-medium text-muted-foreground">Categoria do Produto</TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground text-right">Lucro Bruto (Pagos)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categoryTable.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={2} className="text-center text-muted-foreground py-8">
                    Sem dados disponíveis
                  </TableCell>
                </TableRow>
              ) : (
                <>
                  {categoryTable.map((category, index) => (
                    <TableRow key={index} className="border-border/50">
                      <TableCell className="text-sm font-medium">{category.category}</TableCell>
                      <TableCell className="text-sm text-right tabular-nums">
                        {formatCurrency(category.revenue)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {/* Totals row */}
                  <TableRow className="border-border/50 bg-muted/30 font-medium sticky bottom-0">
                    <TableCell className="text-sm font-semibold">Totais</TableCell>
                    <TableCell className="text-sm text-right tabular-nums font-semibold">
                      {formatCurrency(total)}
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
