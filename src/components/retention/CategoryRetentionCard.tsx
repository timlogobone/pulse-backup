import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CategoryRetention } from "@/hooks/useChurnPrediction";
import { Info, Tags } from "lucide-react";
import { cn } from "@/lib/utils";

interface CategoryRetentionCardProps {
  categories: CategoryRetention[];
  isLoading?: boolean;
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

export function CategoryRetentionCard({ categories, isLoading }: CategoryRetentionCardProps) {
  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Retenção por Categoria</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 bg-muted rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (categories.length === 0) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            <Tags className="h-4 w-4 text-primary" />
            Retenção por Categoria
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-foreground/50 text-center py-8">
            Dados de categoria não disponíveis. Importe dados do GA4 para ver essa análise.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Find average for comparison
  const avgRetention = categories.reduce((sum, c) => sum + c.repeatRate, 0) / categories.length;

  return (
    <TooltipProvider>
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Tags className="h-4 w-4 text-primary" />
            <CardTitle className="text-base font-medium">Performance por Categoria</CardTitle>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-4 w-4 text-foreground/40 cursor-help" />
              </TooltipTrigger>
              <TooltipContent side="right" className="max-w-sm text-sm">
                <p className="font-medium mb-1">Análise por categoria:</p>
                <p>Compare quais categorias de produtos geram mais recompras. Use para priorizar cross-sell e campanhas de reativação.</p>
              </TooltipContent>
            </Tooltip>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="text-right w-28">Receita</TableHead>
                  <TableHead className="text-center w-24">Compras</TableHead>
                  <TableHead className="text-center w-20">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="cursor-help">Pedidos/Cliente</span>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="text-sm">
                        Média de pedidos por cliente que comprou essa categoria
                      </TooltipContent>
                    </Tooltip>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((category, idx) => (
                  <TableRow key={category.category}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-foreground/60 tabular-nums w-4">
                          {idx + 1}.
                        </span>
                        <span className="font-medium text-sm">{category.category}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="text-sm font-medium tabular-nums">
                        {formatCurrency(category.totalRevenue)}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="text-sm tabular-nums">
                        {category.totalCustomers.toLocaleString("pt-BR")}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className={cn(
                        "text-sm font-medium tabular-nums px-2 py-0.5 rounded",
                        category.avgOrdersPerCustomer >= 1.5 
                          ? "bg-emerald-500/20 text-emerald-500" 
                          : category.avgOrdersPerCustomer >= 1.2
                            ? "bg-amber-500/20 text-amber-500"
                            : "bg-muted"
                      )}>
                        {category.avgOrdersPerCustomer.toFixed(1)}x
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Insights */}
          <div className="mt-4 p-3 bg-primary/5 rounded-lg border border-primary/20">
            <p className="text-sm text-foreground/70">
              <span className="font-medium text-foreground">💡 Cross-sell:</span>{" "}
              Categorias com alto pedidos/cliente são ideais para upsell. 
              Considere bundles com categorias de menor frequência para aumentar retenção global.
            </p>
          </div>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
