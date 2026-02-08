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
import { PaymentSummary } from "@/hooks/usePaymentFees";
import { getFeePercentColor, GATEWAY_LABELS } from "@/lib/feesConstants";
import { ArrowUpDown } from "lucide-react";
import { useState } from "react";

interface FeesMethodTableProps {
  data: PaymentSummary[];
  isLoading: boolean;
}

type SortKey = 'revenue' | 'feesEstimated' | 'feesPct' | 'ordersCount' | 'shareRevenue';

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPercent(value: number, decimals = 2): string {
  return `${value.toFixed(decimals)}%`;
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
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Método</TableHead>
            <TableHead>Gateway</TableHead>
            <TableHead 
              className="text-right cursor-pointer hover:bg-muted/50"
              onClick={() => handleSort('ordersCount')}
            >
              <div className="flex items-center justify-end gap-1">
                Pedidos
                <ArrowUpDown className="h-3 w-3" />
              </div>
            </TableHead>
            <TableHead 
              className="text-right cursor-pointer hover:bg-muted/50"
              onClick={() => handleSort('revenue')}
            >
              <div className="flex items-center justify-end gap-1">
                Receita
                <ArrowUpDown className="h-3 w-3" />
              </div>
            </TableHead>
            <TableHead 
              className="text-right cursor-pointer hover:bg-muted/50"
              onClick={() => handleSort('shareRevenue')}
            >
              <div className="flex items-center justify-end gap-1">
                Share
                <ArrowUpDown className="h-3 w-3" />
              </div>
            </TableHead>
            <TableHead 
              className="text-right cursor-pointer hover:bg-muted/50"
              onClick={() => handleSort('feesEstimated')}
            >
              <div className="flex items-center justify-end gap-1">
                Taxas Est.
                <ArrowUpDown className="h-3 w-3" />
              </div>
            </TableHead>
            <TableHead 
              className="text-right cursor-pointer hover:bg-muted/50"
              onClick={() => handleSort('feesPct')}
            >
              <div className="flex items-center justify-end gap-1">
                Taxa %
                <ArrowUpDown className="h-3 w-3" />
              </div>
            </TableHead>
            <TableHead className="text-right">Juros Cliente</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedData.map((item, idx) => (
            <TableRow key={idx}>
              <TableCell>
                <Badge variant={item.method === 'pix' ? 'default' : 'secondary'}>
                  {item.methodLabel}
                </Badge>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {GATEWAY_LABELS[item.gateway] || item.gateway}
              </TableCell>
              <TableCell className="text-right font-mono">
                {item.ordersCount.toLocaleString('pt-BR')}
              </TableCell>
              <TableCell className="text-right font-mono">
                {formatCurrency(item.revenue)}
              </TableCell>
              <TableCell className="text-right font-mono">
                {formatPercent(item.shareRevenue, 1)}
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
            </TableRow>
          ))}
          {sortedData.length === 0 && (
            <TableRow>
              <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                Nenhum dado de pagamento encontrado no período
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
