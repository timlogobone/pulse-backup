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
import { Button } from "@/components/ui/button";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationEllipsis,
} from "@/components/ui/pagination";
import { EcommerceOrder } from "@/hooks/useOrders";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface OrdersTableProps {
  orders: EcommerceOrder[];
  isLoading: boolean;
  currentPage: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
  onPageChange: (page: number) => void;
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

export function OrdersTable({ orders, isLoading, currentPage, totalPages, totalCount, pageSize, onPageChange }: OrdersTableProps) {
  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalCount);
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

  // Generate page numbers to display
  const getPageNumbers = () => {
    const pages: (number | "ellipsis")[] = [];
    const maxVisiblePages = 5;
    
    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1);
      
      if (currentPage > 3) {
        pages.push("ellipsis");
      }
      
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
      
      if (currentPage < totalPages - 2) {
        pages.push("ellipsis");
      }
      
      pages.push(totalPages);
    }
    
    return pages;
  };

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Nº Pedido</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Produtos</TableHead>
              <TableHead className="text-right">Taxas</TableHead>
              <TableHead className="text-right">Frete</TableHead>
              <TableHead className="text-right">Desconto</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Cupom</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((order) => {
              const fees = (order.total || 0) - (order.subtotal || 0) - (order.shipping || 0);
              const isFreeShipping = (order.shipping || 0) === 0;
              
              return (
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
                  <TableCell className="text-right tabular-nums text-orange-400">
                    {fees > 0 ? formatCurrency(fees) : "-"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {isFreeShipping ? (
                      <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30">
                        Frete Grátis
                      </Badge>
                    ) : (
                      formatCurrency(order.shipping || 0)
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-red-400">
                    {order.discount > 0 ? `-${formatCurrency(order.discount)}` : "-"}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatCurrency(order.total || 0)}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {order.coupon || "-"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalCount > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Mostrando {startItem}-{endItem} de {totalCount} pedidos
          </p>
          {totalPages > 1 && (
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onPageChange(currentPage - 1)}
                  disabled={currentPage <= 1}
                  className="gap-1"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Anterior
                </Button>
              </PaginationItem>

              {getPageNumbers().map((page, index) => (
                <PaginationItem key={index}>
                  {page === "ellipsis" ? (
                    <PaginationEllipsis />
                  ) : (
                    <PaginationLink
                      onClick={() => onPageChange(page)}
                      isActive={currentPage === page}
                      className="cursor-pointer"
                    >
                      {page}
                    </PaginationLink>
                  )}
                </PaginationItem>
              ))}

              <PaginationItem>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onPageChange(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                  className="gap-1"
                >
                  Próximo
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </PaginationItem>
            </PaginationContent>
          </Pagination>
          )}
        </div>
      )}
    </div>
  );
}
