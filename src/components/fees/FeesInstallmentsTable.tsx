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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { InstallmentSummary } from "@/hooks/usePaymentFees";
import { getFeePercentColor, ABSORPTION_MODE_LABELS, AbsorptionMode } from "@/lib/feesConstants";
import { AlertTriangle, HelpCircle, TrendingUp, TrendingDown, User, Store } from "lucide-react";
import { cn } from "@/lib/utils";

interface FeesInstallmentsTableProps {
  data: InstallmentSummary[];
  isLoading: boolean;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`;
}

interface HeaderWithTooltipProps {
  label: string;
  tooltip: string;
  align?: 'left' | 'right';
  className?: string;
}

function HeaderWithTooltip({ label, tooltip, align = 'right', className }: HeaderWithTooltipProps) {
  return (
    <TableHead className={cn(align === 'right' ? "text-right" : "text-left", className)}>
      <div className={cn(
        "flex items-center gap-1.5",
        align === 'right' ? "justify-end" : "justify-start"
      )}>
        <span>{label}</span>
        <Tooltip>
          <TooltipTrigger asChild>
            <HelpCircle className="h-3.5 w-3.5 text-muted-foreground/60 hover:text-muted-foreground" />
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs">
            <p className="text-xs">{tooltip}</p>
          </TooltipContent>
        </Tooltip>
      </div>
    </TableHead>
  );
}

export function FeesInstallmentsTable({ data, isLoading }: FeesInstallmentsTableProps) {
  const totalRevenue = data.reduce((sum, d) => sum + d.revenue, 0);
  const totalFees = data.reduce((sum, d) => sum + d.feesEstimated, 0);
  const totalProfitLoss = data.reduce((sum, d) => sum + d.profitLoss, 0);
  const totalCustomerInterest = data.reduce((sum, d) => sum + d.customerPaidInterest, 0);

  // Check if there's any customer paid interest (hybrid mode)
  const hasCustomerInterest = totalCustomerInterest > 0;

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
    <TooltipProvider delayDuration={200}>
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <HeaderWithTooltip 
                label="Parcelas" 
                tooltip="Número de parcelas escolhidas pelo cliente (1x a 12x)"
                align="left"
              />
              <HeaderWithTooltip 
                label="Quem Absorve" 
                tooltip="Indica se a taxa é absorvida pelo lojista ou repassada ao cliente via juros"
                align="left"
              />
              <HeaderWithTooltip 
                label="Pedidos" 
                tooltip="Quantidade de pedidos pagos neste parcelamento"
              />
              <HeaderWithTooltip 
                label="Receita" 
                tooltip="Soma do subtotal dos pedidos (valor dos produtos)"
              />
              <HeaderWithTooltip 
                label="Taxas Est." 
                tooltip="Valor estimado de taxas (MDR) baseado nas regras configuradas para cada parcela"
              />
              <HeaderWithTooltip 
                label="Taxa %" 
                tooltip="Percentual da receita consumido por taxas. Parcelas maiores têm taxas maiores (10-12x pode chegar a 12-15%)"
              />
              <HeaderWithTooltip 
                label="Juros Cliente" 
                tooltip="Valor de juros/acréscimo repassado ao cliente (quando configurado 'Cliente paga juros')"
              />
              {hasCustomerInterest && (
                <HeaderWithTooltip 
                  label="Lucro/Prejuízo" 
                  tooltip="Margem sobre parcelamento = Juros cobrados do Cliente - Taxa do Gateway. Positivo = lucro, negativo = prejuízo"
                />
              )}
              <HeaderWithTooltip 
                label="Ticket Médio" 
                tooltip="Valor médio dos pedidos neste parcelamento (Receita ÷ Pedidos)"
              />
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((item, idx) => {
              const shareRevenue = totalRevenue > 0 ? (item.revenue / totalRevenue) * 100 : 0;
              const isHighFee = item.feesPct > 10;
              const isDrainingMargin = item.feesPct > 12 && shareRevenue > 5;
              const isMerchantAbsorbs = item.absorptionMode === 'merchant_absorbs';
              const hasProfitLoss = item.customerPaidInterest > 0;

              return (
                <TableRow 
                  key={item.installments} 
                  className={cn(
                    idx % 2 === 0 ? "bg-background" : "bg-muted/30",
                    isDrainingMargin && "bg-destructive/5",
                    "hover:bg-muted/50 transition-colors"
                  )}
                >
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
                          <TooltipContent className="max-w-xs">
                            <p className="font-medium">Taxa alta drenando margem</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              Taxa de {formatPercent(item.feesPct)} com share de {formatPercent(shareRevenue)}. 
                              Considere limitar parcelamento ou repassar juros ao cliente.
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge 
                      variant={isMerchantAbsorbs ? "secondary" : "outline"}
                      className={cn(
                        "gap-1",
                        isMerchantAbsorbs ? "" : "border-primary/50 text-primary"
                      )}
                    >
                      {isMerchantAbsorbs ? (
                        <>
                          <Store className="h-3 w-3" />
                          Lojista
                        </>
                      ) : (
                        <>
                          <User className="h-3 w-3" />
                          Cliente
                        </>
                      )}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums font-medium">
                    {item.ordersCount.toLocaleString('pt-BR')}
                  </TableCell>
                  <TableCell className="text-right tabular-nums font-medium">
                    {formatCurrency(item.revenue)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums font-medium">
                    {formatCurrency(item.feesEstimated)}
                  </TableCell>
                  <TableCell className={cn(
                    "text-right tabular-nums font-semibold",
                    getFeePercentColor(item.feesPct)
                  )}>
                    {formatPercent(item.feesPct)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {formatCurrency(item.customerPaidInterest)}
                  </TableCell>
                  {hasCustomerInterest && (
                    <TableCell className={cn(
                      "text-right tabular-nums font-semibold",
                      item.profitLoss > 0 ? "text-primary" : item.profitLoss < 0 ? "text-destructive" : ""
                    )}>
                      <div className="flex items-center justify-end gap-1">
                        {item.profitLoss > 0 ? (
                          <TrendingUp className="h-3.5 w-3.5" />
                        ) : item.profitLoss < 0 ? (
                          <TrendingDown className="h-3.5 w-3.5" />
                        ) : null}
                        {item.profitLoss >= 0 ? "+" : ""}{formatCurrency(item.profitLoss)}
                      </div>
                    </TableCell>
                  )}
                  <TableCell className="text-right tabular-nums font-medium">
                    {formatCurrency(item.avgTicket)}
                  </TableCell>
                </TableRow>
              );
            })}
            {data.length === 0 && (
              <TableRow>
                <TableCell colSpan={hasCustomerInterest ? 10 : 9} className="text-center text-muted-foreground py-8">
                  Nenhum dado de parcelamento encontrado
                </TableCell>
              </TableRow>
            )}
            {data.length > 0 && (
              <TableRow className="bg-muted/70 font-semibold hover:bg-muted/70">
                <TableCell>Total</TableCell>
                <TableCell />
                <TableCell className="text-right tabular-nums">
                  {data.reduce((sum, d) => sum + d.ordersCount, 0).toLocaleString('pt-BR')}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCurrency(totalRevenue)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCurrency(totalFees)}
                </TableCell>
                <TableCell className={cn(
                  "text-right tabular-nums",
                  getFeePercentColor(totalRevenue > 0 ? (totalFees / totalRevenue) * 100 : 0)
                )}>
                  {formatPercent(totalRevenue > 0 ? (totalFees / totalRevenue) * 100 : 0)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCurrency(totalCustomerInterest)}
                </TableCell>
                {hasCustomerInterest && (
                  <TableCell className={cn(
                    "text-right tabular-nums font-bold",
                    totalProfitLoss > 0 ? "text-primary" : totalProfitLoss < 0 ? "text-destructive" : ""
                  )}>
                    <div className="flex items-center justify-end gap-1">
                      {totalProfitLoss > 0 ? (
                        <TrendingUp className="h-4 w-4" />
                      ) : totalProfitLoss < 0 ? (
                        <TrendingDown className="h-4 w-4" />
                      ) : null}
                      {totalProfitLoss >= 0 ? "+" : ""}{formatCurrency(totalProfitLoss)}
                    </div>
                  </TableCell>
                )}
                <TableCell className="text-right tabular-nums">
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
