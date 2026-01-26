import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MonthlyFunnelData } from "@/hooks/useTrafficAnalysis";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface TrafficFunnelHistoryTableProps {
  data: MonthlyFunnelData[];
  isLoading: boolean;
}

function formatNumber(value: number): string {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}k`;
  }
  return new Intl.NumberFormat("pt-BR").format(Math.round(value));
}

function VariationCell({ current, previous }: { current: number; previous: number }) {
  if (previous === 0) return <span className="text-muted-foreground">—</span>;
  
  const delta = current - previous;
  const deltaType = delta > 0 ? "positive" : delta < 0 ? "negative" : "neutral";
  const Icon = deltaType === "positive" ? TrendingUp : deltaType === "negative" ? TrendingDown : Minus;
  
  return (
    <div className={cn(
      "flex items-center gap-1 text-xs",
      deltaType === "positive" && "text-success",
      deltaType === "negative" && "text-destructive",
      deltaType === "neutral" && "text-muted-foreground",
    )}>
      <Icon className="h-3 w-3" />
      <span>{delta > 0 ? "+" : ""}{delta.toFixed(2)}pp</span>
    </div>
  );
}

export function TrafficFunnelHistoryTable({ data, isLoading }: TrafficFunnelHistoryTableProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Histórico do Funil por Mês</CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[400px] w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Histórico do Funil por Mês</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-[200px] text-muted-foreground">
            Sem dados históricos disponíveis.
          </div>
        </CardContent>
      </Card>
    );
  }

  const metrics = [
    { key: "viewPage", label: "page_view" },
    { key: "addToCart", label: "add_to_cart" },
    { key: "checkout", label: "begin_checkout" },
    { key: "purchase", label: "purchase" },
  ];

  const rates = [
    { key: "viewToCart", label: "page_view → add_to_cart" },
    { key: "cartToCheckout", label: "add_to_cart → checkout" },
    { key: "checkoutToPurchase", label: "checkout → purchase" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Histórico do Funil por Mês</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {/* Absolute Values Section */}
        <div className="mb-6">
          <h4 className="text-sm font-medium text-muted-foreground mb-3">Usuários Ativos (valores absolutos)</h4>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[150px]">Métrica</TableHead>
                {data.map((month) => (
                  <TableHead key={month.month} className="text-center">{month.monthLabel}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {metrics.map((metric) => (
                <TableRow key={metric.key}>
                  <TableCell className="font-medium text-xs">{metric.label}</TableCell>
                  {data.map((month) => (
                    <TableCell key={month.month} className="text-center tabular-nums">
                      {formatNumber(month[metric.key as keyof MonthlyFunnelData] as number)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Completion Rates Section */}
        <div className="mb-6">
          <h4 className="text-sm font-medium text-muted-foreground mb-3">Taxa de Conclusão (%)</h4>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[200px]">Etapa</TableHead>
                {data.map((month) => (
                  <TableHead key={month.month} className="text-center">{month.monthLabel}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rates.map((rate) => (
                <TableRow key={rate.key}>
                  <TableCell className="font-medium text-xs">{rate.label}</TableCell>
                  {data.map((month) => (
                    <TableCell key={month.month} className="text-center tabular-nums">
                      {(month[rate.key as keyof MonthlyFunnelData] as number).toFixed(2)}%
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* MoM Variation Section */}
        <div>
          <h4 className="text-sm font-medium text-muted-foreground mb-3">Variação MoM (pp)</h4>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[200px]">Etapa</TableHead>
                {data.slice(1).map((month) => (
                  <TableHead key={month.month} className="text-center">{month.monthLabel}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rates.map((rate) => (
                <TableRow key={rate.key}>
                  <TableCell className="font-medium text-xs">{rate.label}</TableCell>
                  {data.slice(1).map((month, idx) => (
                    <TableCell key={month.month} className="text-center">
                      <VariationCell 
                        current={month[rate.key as keyof MonthlyFunnelData] as number} 
                        previous={data[idx][rate.key as keyof MonthlyFunnelData] as number} 
                      />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
