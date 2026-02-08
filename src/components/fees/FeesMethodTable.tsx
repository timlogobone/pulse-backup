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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { PaymentSummary } from "@/hooks/usePaymentFees";
import { getFeePercentColor, GATEWAY_LABELS } from "@/lib/feesConstants";
import { ArrowUpDown, HelpCircle } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface FeesMethodTableProps {
  data: PaymentSummary[];
  isLoading: boolean;
}

type SortKey = 'revenue' | 'feesEstimated' | 'feesPct' | 'ordersCount' | 'shareRevenue';

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPercent(value: number, decimals = 2): string {
  return `${value.toFixed(decimals)}%`;
}

interface HeaderWithTooltipProps {
  label: string;
  tooltip: string;
  sortKey?: SortKey;
  currentSortKey?: SortKey;
  onSort?: (key: SortKey) => void;
  align?: 'left' | 'right';
}

function HeaderWithTooltip({ label, tooltip, sortKey, currentSortKey, onSort, align = 'right' }: HeaderWithTooltipProps) {
  const isSortable = sortKey && onSort;
  const isActive = sortKey === currentSortKey;
  
  return (
    <TableHead 
      className={cn(
        align === 'right' ? "text-right" : "text-left",
        isSortable && "cursor-pointer hover:bg-muted/50 select-none"
      )}
      onClick={() => isSortable && onSort(sortKey)}
    >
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
        {isSortable && (
          <ArrowUpDown className={cn("h-3 w-3", isActive && "text-primary")} />
        )}
      </div>
    </TableHead>
  );
}

export function FeesMethodTable({ data, isLoading }: FeesMethodTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('revenue');
  const [sortAsc, setSortAsc] = useState(false);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const sortedData = [...data].sort((a, b) => {
    const multiplier = sortAsc ? 1 : -1;
    return (a[sortKey] - b[sortKey]) * multiplier;
  });

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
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
                label="Método" 
                tooltip="Forma de pagamento utilizada (PIX, Cartão, Boleto)"
                align="left"
              />
              <HeaderWithTooltip 
                label="Gateway" 
                tooltip="Processador de pagamento que cobra a taxa (ex: PagHiper, Appmax)"
                align="left"
              />
              <HeaderWithTooltip 
                label="Pedidos" 
                tooltip="Quantidade de pedidos pagos no período selecionado"
                sortKey="ordersCount"
                currentSortKey={sortKey}
                onSort={handleSort}
              />
              <HeaderWithTooltip 
                label="Receita" 
                tooltip="Soma do subtotal dos pedidos (valor dos produtos)"
                sortKey="revenue"
                currentSortKey={sortKey}
                onSort={handleSort}
              />
              <HeaderWithTooltip 
                label="Base Taxa" 
                tooltip="Valor usado para cálculo da taxa do gateway. PIX: produtos+frete. Cartão: valor total pago (produtos+frete+acréscimo)"
              />
              <HeaderWithTooltip 
                label="Share" 
                tooltip="Participação percentual deste método na receita total do período"
                sortKey="shareRevenue"
                currentSortKey={sortKey}
                onSort={handleSort}
              />
              <HeaderWithTooltip 
                label="Taxas Est." 
                tooltip="Valor estimado de taxas baseado nas regras configuradas (MDR × Base Taxa)"
                sortKey="feesEstimated"
                currentSortKey={sortKey}
                onSort={handleSort}
              />
              <HeaderWithTooltip 
                label="Taxa %" 
                tooltip="Percentual da BASE TAXA consumido por taxas. Verde (<3%) = saudável, Vermelho (>6%) = atenção"
                sortKey="feesPct"
                currentSortKey={sortKey}
                onSort={handleSort}
              />
              <HeaderWithTooltip 
                label="Juros Cliente" 
                tooltip="Valor de juros/acréscimo que foi repassado ao cliente (campo 'acréscimo' do pedido)"
              />
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedData.map((item, idx) => (
              <TableRow 
                key={idx} 
                className={cn(
                  idx % 2 === 0 ? "bg-background" : "bg-muted/30",
                  "hover:bg-muted/50 transition-colors"
                )}
              >
                <TableCell>
                  <Badge variant={item.method === 'pix' ? 'default' : 'secondary'}>
                    {item.methodLabel}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {GATEWAY_LABELS[item.gateway] || item.gateway}
                </TableCell>
                <TableCell className="text-right tabular-nums font-medium">
                  {item.ordersCount.toLocaleString('pt-BR')}
                </TableCell>
                <TableCell className="text-right tabular-nums font-medium">
                  {formatCurrency(item.revenue)}
                </TableCell>
                <TableCell className="text-right tabular-nums font-medium text-primary">
                  {formatCurrency(item.transactionValue)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatPercent(item.shareRevenue, 1)}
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
              </TableRow>
            ))}
            {sortedData.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                  Nenhum dado de pagamento encontrado no período
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </TooltipProvider>
  );
}
