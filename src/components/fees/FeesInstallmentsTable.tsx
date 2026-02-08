import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { InstallmentSummary } from "@/hooks/usePaymentFees";
import { getFeePercentColor } from "@/lib/feesConstants";
import { AlertTriangle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface FeesInstallmentsTableProps {
  data: InstallmentSummary[];
  isLoading: boolean;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`;
}

export function FeesInstallmentsTable({ data, isLoading }: FeesInstallmentsTableProps) {
  const totalRevenue = data.reduce((sum, d) => sum + d.revenue, 0);
  const totalFees = data.reduce((sum, d) => sum + d.feesEstimated, 0);

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Parcelas</TableHead>
              <TableHead className="text-right">Pedidos</TableHead>
              <TableHead className="text-right">Receita</TableHead>
              <TableHead className="w-32">Share</TableHead>
              <TableHead className="text-right">Taxas Est.</TableHead>
              <TableHead className="text-right">Taxa %</TableHead>
              <TableHead className="text-right">Juros Cliente</TableHead>
              <TableHead className="text-right">Ticket Médio</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((item) => {
              const shareRevenue = totalRevenue > 0 ? (item.revenue / totalRevenue) * 100 : 0;
              const isHighFee = item.feesPct > 10;
              const isDrainingMargin = item.feesPct > 12 && shareRevenue > 5;

              return (
                <TableRow key={item.installments} className={isDrainingMargin ? "bg-destructive/5" : ""}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Badge variant={item.installments === 1 ? 'default' : 'outline'}>
                        {item.installments}x
                      </Badge>
                      {isDrainingMargin && (
                        <Tooltip>
                          <TooltipTrigger>
                            <AlertTriangle className="h-4 w-4 text-destructive" />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Taxa alta ({formatPercent(item.feesPct)}) com share significativo ({formatPercent(shareRevenue)})</p>
                            <p className="text-xs text-muted-foreground">Considere limitar ou repassar juros</p>
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {item.ordersCount.toLocaleString('pt-BR')}
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {formatCurrency(item.revenue)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Progress value={shareRevenue} className="h-2 w-16" />
                      <span className="text-xs font-mono text-muted-foreground">
                        {shareRevenue.toFixed(1)}%
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {formatCurrency(item.feesEstimated)}
                  </TableCell>
                  <TableCell className={`text-right font-mono font-semibold ${getFeePercentColor(item.feesPct)}`}>
                    {formatPercent(item.feesPct)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-muted-foreground">
                    {formatCurrency(item.customerPaidInterest)}
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {formatCurrency(item.avgTicket)}
                  </TableCell>
                </TableRow>
              );
            })}
            {data.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                  Nenhum dado de parcelamento encontrado
                </TableCell>
              </TableRow>
            )}
            {data.length > 0 && (
              <TableRow className="bg-muted/50 font-semibold">
                <TableCell>Total</TableCell>
                <TableCell className="text-right font-mono">
                  {data.reduce((sum, d) => sum + d.ordersCount, 0).toLocaleString('pt-BR')}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {formatCurrency(totalRevenue)}
                </TableCell>
                <TableCell>
                  <Progress value={100} className="h-2 w-16" />
                </TableCell>
                <TableCell className="text-right font-mono">
                  {formatCurrency(totalFees)}
                </TableCell>
                <TableCell className={`text-right font-mono ${getFeePercentColor(totalRevenue > 0 ? (totalFees / totalRevenue) * 100 : 0)}`}>
                  {formatPercent(totalRevenue > 0 ? (totalFees / totalRevenue) * 100 : 0)}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {formatCurrency(data.reduce((sum, d) => sum + d.customerPaidInterest, 0))}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {formatCurrency(data.reduce((sum, d) => sum + d.ordersCount, 0) > 0 
                    ? totalRevenue / data.reduce((sum, d) => sum + d.ordersCount, 0) 
                    : 0
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </TooltipProvider>
  );
}
