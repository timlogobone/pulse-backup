import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CustomerRFV, CLUSTER_LABELS } from "@/hooks/useCustomerIntelligence";
import { Users, Search, ChevronLeft, ChevronRight, X, Info } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface CustomerTableProps {
  customers: CustomerRFV[];
  selectedCluster?: string | null;
  onClearFilter?: () => void;
  isLoading?: boolean;
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};

const PAGE_SIZE = 50;

export function CustomerTable({ 
  customers, 
  selectedCluster, 
  onClearFilter,
  isLoading 
}: CustomerTableProps) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // Filter customers
  const filteredCustomers = useMemo(() => {
    let result = customers;

    if (selectedCluster) {
      result = result.filter(c => c.cluster === selectedCluster);
    }

    if (search.trim()) {
      const searchLower = search.toLowerCase();
      result = result.filter(c => 
        c.customer_email.toLowerCase().includes(searchLower) ||
        c.customer_name?.toLowerCase().includes(searchLower) ||
        c.city?.toLowerCase().includes(searchLower) ||
        c.state?.toLowerCase().includes(searchLower)
      );
    }

    return result;
  }, [customers, selectedCluster, search]);

  // Pagination
  const totalPages = Math.ceil(filteredCustomers.length / PAGE_SIZE);
  const paginatedCustomers = filteredCustomers.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  // Reset page when filters change
  React.useEffect(() => {
    setPage(1);
  }, [selectedCluster, search]);

  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Clientes</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-3">
            <div className="h-10 bg-muted rounded" />
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 bg-muted rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const clusterConfig = selectedCluster ? CLUSTER_LABELS[selectedCluster] : null;

  return (
    <TooltipProvider>
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              <CardTitle className="text-base font-medium">Clientes</CardTitle>
              {selectedCluster && clusterConfig && (
                <span 
                  className="text-xs px-2 py-0.5 rounded-full text-white ml-2"
                  style={{ backgroundColor: clusterConfig.color }}
                >
                  {clusterConfig.label}
                </span>
              )}
              <span className="text-xs text-foreground/50 font-normal tabular-nums">
                ({filteredCustomers.length.toLocaleString("pt-BR")})
              </span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className="h-4 w-4 text-foreground/40 cursor-help" />
                </TooltipTrigger>
                <TooltipContent side="right" className="max-w-sm text-sm">
                  <p className="font-medium mb-1">Lista de Clientes:</p>
                  <p>Visão detalhada dos clientes com métricas RFV. Use a busca para encontrar clientes específicos ou clique em um cluster na seção acima para filtrar.</p>
                </TooltipContent>
              </Tooltip>
            </div>
            {selectedCluster && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onClearFilter}
                className="h-7 text-xs"
              >
                <X className="h-3 w-3 mr-1" />
                Limpar filtro
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-foreground/40" />
            <Input
              placeholder="Buscar por email, nome, cidade..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Table */}
          {filteredCustomers.length === 0 ? (
            <p className="text-sm text-foreground/50 text-center py-8">
              Nenhum cliente encontrado.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cliente</TableHead>
                      <TableHead className="text-center w-16">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="cursor-help">R</span>
                          </TooltipTrigger>
                          <TooltipContent side="bottom" className="text-sm">
                            Recência: dias desde a última compra. Verde ≤30d, Azul ≤60d, Amarelo ≤90d, Vermelho &gt;90d.
                          </TooltipContent>
                        </Tooltip>
                      </TableHead>
                      <TableHead className="text-center w-16">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="cursor-help">F</span>
                          </TooltipTrigger>
                          <TooltipContent side="bottom" className="text-sm">
                            Frequência: número total de pedidos do cliente.
                          </TooltipContent>
                        </Tooltip>
                      </TableHead>
                      <TableHead className="text-right w-28">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="cursor-help">V</span>
                          </TooltipTrigger>
                          <TooltipContent side="bottom" className="text-sm">
                            Valor: receita total gerada pelo cliente (LTV atual).
                          </TooltipContent>
                        </Tooltip>
                      </TableHead>
                      <TableHead className="w-28">Cluster</TableHead>
                      <TableHead className="w-24">Última Compra</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedCustomers.map((customer) => {
                      const cluster = CLUSTER_LABELS[customer.cluster] || CLUSTER_LABELS.outros;
                      return (
                        <TableRow key={customer.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium text-sm truncate max-w-[200px]">
                                {customer.customer_name || customer.customer_email}
                              </p>
                              {customer.customer_name && (
                                <p className="text-xs text-foreground/50 truncate max-w-[200px]">
                                  {customer.customer_email}
                                </p>
                              )}
                              {(customer.city || customer.state) && (
                                <p className="text-xs text-foreground/40">
                                  {[customer.city, customer.state].filter(Boolean).join(" - ")}
                                </p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <span className={cn(
                              "text-sm font-medium tabular-nums",
                              customer.days_since_last_order <= 30 ? "text-emerald-500" :
                              customer.days_since_last_order <= 60 ? "text-blue-500" :
                              customer.days_since_last_order <= 90 ? "text-amber-500" :
                              "text-red-500"
                            )}>
                              {customer.days_since_last_order}d
                            </span>
                          </TableCell>
                          <TableCell className="text-center">
                            <span className="text-sm font-medium tabular-nums">{customer.total_orders}x</span>
                          </TableCell>
                          <TableCell className="text-right">
                            <span className="text-sm font-medium tabular-nums">
                              {formatCurrency(customer.total_revenue)}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span
                              className="text-xs px-2 py-0.5 rounded-full text-white"
                              style={{ backgroundColor: cluster.color }}
                            >
                              {cluster.label}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span className="text-xs text-foreground/60 tabular-nums">
                              {format(parseISO(customer.last_order_date), "dd/MM/yy", { locale: ptBR })}
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-2">
                  <p className="text-xs text-foreground/50 tabular-nums">
                    Mostrando {((page - 1) * PAGE_SIZE) + 1}-{Math.min(page * PAGE_SIZE, filteredCustomers.length)} de {filteredCustomers.length.toLocaleString("pt-BR")}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="h-8"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-sm text-foreground/60 tabular-nums">
                      {page} / {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                      className="h-8"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
