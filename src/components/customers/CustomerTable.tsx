import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CustomerRFV, CLUSTER_LABELS } from "@/hooks/useCustomerIntelligence";
import { useCustomerFilters } from "@/hooks/useCustomerFilters";
import { CustomerAdvancedFilters, AdvancedFilters, EMPTY_FILTERS, FilterPreset } from "./CustomerAdvancedFilters";
import { Users, Search, Download, Info, X } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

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

const PAGE_SIZE = 25;

// Available cluster filters
const CLUSTER_FILTERS = [
  { value: "all", label: "Todos" },
  { value: "vip", label: "VIP", color: "#22c55e" },
  { value: "ativo_recorrente", label: "Ativo Recorrente", color: "#3b82f6" },
  { value: "novo", label: "Novo", color: "#a855f7" },
  { value: "one_timer_sumindo", label: "One-timer", color: "#06b6d4" },
  { value: "em_risco", label: "Em Risco", color: "#f59e0b" },
  { value: "perdido", label: "Perdido", color: "#ef4444" },
  { value: "outros", label: "Outros", color: "#6b7280" },
];

export function CustomerTable({ 
  customers, 
  selectedCluster: externalCluster, 
  onClearFilter,
  isLoading 
}: CustomerTableProps) {
  const [search, setSearch] = useState("");
  const [internalCluster, setInternalCluster] = useState<string>("all");
  const [advancedFilters, setAdvancedFilters] = useState<AdvancedFilters>(EMPTY_FILTERS);
  const [activePreset, setActivePreset] = useState<string | null>(null);

  // Use external cluster if provided, otherwise use internal
  const activeCluster = externalCluster || (internalCluster !== "all" ? internalCluster : null);

  // Use the dedicated filter hook
  const filteredCustomers = useCustomerFilters(
    customers,
    advancedFilters,
    search,
    activeCluster
  );

  // Limit to PAGE_SIZE
  const displayedCustomers = filteredCustomers.slice(0, PAGE_SIZE);

  const handleClearAdvancedFilters = () => {
    setAdvancedFilters(EMPTY_FILTERS);
    setActivePreset(null);
  };

  const handlePresetSelect = (preset: FilterPreset | null) => {
    setActivePreset(preset?.id || null);
  };

  // Reset internal filter when external changes
  React.useEffect(() => {
    if (externalCluster) {
      setInternalCluster("all");
    }
  }, [externalCluster]);

  // Export function
  const handleExport = () => {
    if (filteredCustomers.length === 0) {
      toast.error("Nenhum cliente para exportar");
      return;
    }

    const headers = ["Nome", "Email", "Cidade", "Estado", "Recência (dias)", "Frequência", "Valor Total", "Cluster", "Última Compra"];
    const rows = filteredCustomers.map(c => [
      c.customer_name || "",
      c.customer_email,
      c.city || "",
      c.state || "",
      c.days_since_last_order.toString(),
      c.total_orders.toString(),
      c.total_revenue.toFixed(2),
      CLUSTER_LABELS[c.cluster]?.label || c.cluster,
      format(parseISO(c.last_order_date), "dd/MM/yyyy", { locale: ptBR })
    ]);

    const csvContent = [
      headers.join(";"),
      ...rows.map(row => row.join(";"))
    ].join("\n");

    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `clientes_${activeCluster || "todos"}_${format(new Date(), "yyyy-MM-dd")}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(`${filteredCustomers.length} clientes exportados`);
  };

  const handleClearFilter = () => {
    setInternalCluster("all");
    if (onClearFilter) onClearFilter();
  };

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

  return (
    <TooltipProvider>
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              <CardTitle className="text-base font-medium">Clientes</CardTitle>
              <span className="text-xs text-foreground/50 font-normal tabular-nums">
                ({filteredCustomers.length.toLocaleString("pt-BR")})
              </span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className="h-4 w-4 text-foreground/40 cursor-help" />
                </TooltipTrigger>
                <TooltipContent side="right" className="max-w-sm text-sm">
                  <p className="font-medium mb-1">Lista de Clientes:</p>
                  <p>Visão detalhada dos clientes com métricas RFV. Use os filtros para segmentar por tipo de cliente.</p>
                </TooltipContent>
              </Tooltip>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExport}
              className="h-8 text-xs gap-1.5"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Advanced Filters */}
          <CustomerAdvancedFilters
            filters={advancedFilters}
            onFiltersChange={setAdvancedFilters}
            onClear={handleClearAdvancedFilters}
            activePreset={activePreset}
            onPresetSelect={handlePresetSelect}
          />

          {/* Search and Filters */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-foreground/40" />
              <Input
                placeholder="Buscar por email, nome, cidade..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Cluster Filter Pills */}
            <div className="flex flex-wrap gap-2">
              {CLUSTER_FILTERS.map((filter) => {
                const isActive = filter.value === "all" 
                  ? !activeCluster 
                  : activeCluster === filter.value;
                
                return (
                  <button
                    key={filter.value}
                    onClick={() => {
                      if (externalCluster && onClearFilter) {
                        onClearFilter();
                      }
                      setInternalCluster(filter.value);
                    }}
                    className={cn(
                      "px-3 py-1.5 rounded-full text-xs font-medium transition-all",
                      isActive
                        ? "text-white"
                        : "bg-muted/50 text-foreground/70 hover:bg-muted"
                    )}
                    style={{
                      backgroundColor: isActive && filter.color ? filter.color : undefined,
                    }}
                  >
                    {filter.label}
                  </button>
                );
              })}
              
              {activeCluster && (
                <button
                  onClick={handleClearFilter}
                  className="px-2 py-1.5 rounded-full text-xs font-medium bg-destructive/10 text-destructive hover:bg-destructive/20 transition-all flex items-center gap-1"
                >
                  <X className="h-3 w-3" />
                  Limpar
                </button>
              )}
            </div>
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
                    {displayedCustomers.map((customer) => {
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

              {/* Footer info */}
              <div className="flex items-center justify-between pt-2 border-t border-border/50">
                <p className="text-xs text-foreground/50 tabular-nums">
                  Mostrando {displayedCustomers.length} de {filteredCustomers.length.toLocaleString("pt-BR")} clientes
                </p>
                {filteredCustomers.length > PAGE_SIZE && (
                  <p className="text-xs text-foreground/40">
                    Use o botão Exportar para ver todos
                  </p>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
