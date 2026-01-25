import { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { OrdersTable } from "@/components/orders/OrdersTable";
import { OrdersFilters } from "@/components/orders/OrdersFilters";
import { OrdersSummaryCards } from "@/components/orders/OrdersSummaryCards";
import { ShippingAnalysis } from "@/components/orders/ShippingAnalysis";
import { useOrders, calculateDateRange, DateRange, StatusFilter } from "@/hooks/useOrders";
import { Button } from "@/components/ui/button";
import { RefreshCw, Download, ChevronDown, ChevronUp } from "lucide-react";
import { format } from "date-fns";

const PAGE_SIZE = 50;

export default function OrdersPage() {
  const [dateRange, setDateRange] = useState<DateRange>(calculateDateRange("today"));
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const [showAnalysis, setShowAnalysis] = useState(true);

  const { orders, summary, totalCount, isLoading, refetch } = useOrders({
    dateRange,
    search,
    status,
    page,
    pageSize: PAGE_SIZE,
  });

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  // Reset page when filters change
  const handleDateRangeChange = (range: DateRange) => {
    setDateRange(range);
    setPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleStatusChange = (value: StatusFilter) => {
    setStatus(value);
    setPage(1);
  };

  const handleExportCSV = () => {
    if (orders.length === 0) return;

    const headers = ["Data", "Nº Pedido", "Cliente", "Email", "Status", "Pago", "Produtos", "Frete", "Desconto", "Total"];
    const rows = orders.map((order) => [
      format(new Date(order.order_date), "dd/MM/yyyy HH:mm"),
      order.order_number || order.external_id,
      order.customer_name || "",
      order.customer_email || "",
      order.status_raw || order.status,
      order.is_paid ? "Sim" : "Não",
      order.subtotal?.toFixed(2) || "0.00",
      order.shipping?.toFixed(2) || "0.00",
      order.discount?.toFixed(2) || "0.00",
      order.total?.toFixed(2) || "0.00",
    ]);

    const csvContent = [
      headers.join(";"),
      ...rows.map((row) => row.join(";")),
    ].join("\n");

    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `pedidos_${format(dateRange.from, "yyyy-MM-dd")}_${format(dateRange.to, "yyyy-MM-dd")}.csv`;
    link.click();
  };

  return (
    <AppLayout>
      <PageHeader
        title="Pedidos"
        description="Conferência de pedidos sincronizados da Wbuy"
      >
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isLoading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
          Atualizar
        </Button>
        <Button variant="outline" size="sm" onClick={handleExportCSV} disabled={orders.length === 0}>
          <Download className="h-4 w-4 mr-2" />
          Exportar CSV
        </Button>
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => setShowAnalysis(!showAnalysis)}
          className="gap-1"
        >
          {showAnalysis ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          Análise
        </Button>
      </PageHeader>

      <OrdersFilters
        dateRange={dateRange}
        onDateRangeChange={handleDateRangeChange}
        search={search}
        onSearchChange={handleSearchChange}
        status={status}
        onStatusChange={handleStatusChange}
      />

      <OrdersSummaryCards summary={summary} isLoading={isLoading} />
      
      {showAnalysis && <ShippingAnalysis summary={summary} isLoading={isLoading} />}

      <OrdersTable
        orders={orders}
        isLoading={isLoading}
        currentPage={page}
        totalPages={totalPages}
        totalCount={totalCount}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </AppLayout>
  );
}
