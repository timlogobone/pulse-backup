import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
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
import { EcommerceOrder } from "@/hooks/useOrders";

interface OrdersTableProps {
  orders: EcommerceOrder[];
  isLoading: boolean;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function getStatusBadge(status: string, isPaid: boolean) {
  // Normalize status
  const normalizedStatus = status.toLowerCase();

  if (isPaid) {
    if (normalizedStatus.includes("entregue") || normalizedStatus.includes("delivered")) {
      return <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Entregue</Badge>;
    }
    if (normalizedStatus.includes("enviado") || normalizedStatus.includes("shipped") || normalizedStatus.includes("transporte")) {
      return <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30">Enviado</Badge>;
    }
    return <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30">Pago</Badge>;
  }

  if (
    normalizedStatus.includes("cancelado") ||
    normalizedStatus.includes("cancelled") ||
    normalizedStatus.includes("estornado") ||
    normalizedStatus.includes("reembolsado")
  ) {
    return <Badge className="bg-red-500/20 text-red-400 border-red-500/30">Cancelado</Badge>;
  }

  if (
    normalizedStatus.includes("pendente") ||
    normalizedStatus.includes("aguardando") ||
    normalizedStatus.includes("pending")
  ) {
    return <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">Pendente</Badge>;
  }

  return <Badge variant="secondary">{status || "N/A"}</Badge>;
}

export function OrdersTable({ orders, isLoading }: OrdersTableProps) {
  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 10 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>Nenhum pedido encontrado para o período selecionado.</p>
        <p className="text-sm mt-2">Sincronize a integração Wbuy para carregar os pedidos.</p>
      </div>
    );
  }

  return (
    <div className="rounded-md border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Data</TableHead>
            <TableHead>Nº Pedido</TableHead>
            <TableHead>Cliente</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Produtos</TableHead>
            <TableHead className="text-right">Frete</TableHead>
            <TableHead className="text-right">Desconto</TableHead>
            <TableHead className="text-right">Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => (
            <TableRow key={order.id}>
              <TableCell className="whitespace-nowrap">
                {format(new Date(order.order_date), "dd/MM/yyyy HH:mm", { locale: ptBR })}
              </TableCell>
              <TableCell className="font-mono text-sm">
                {order.order_number || order.external_id}
              </TableCell>
              <TableCell className="max-w-[200px] truncate">
                {order.customer_name || "-"}
              </TableCell>
              <TableCell>
                {getStatusBadge(order.status_raw || order.status, order.is_paid)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatCurrency(order.subtotal || 0)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatCurrency(order.shipping || 0)}
              </TableCell>
              <TableCell className="text-right tabular-nums text-red-400">
                {order.discount > 0 ? `-${formatCurrency(order.discount)}` : "-"}
              </TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                {formatCurrency(order.total || 0)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
