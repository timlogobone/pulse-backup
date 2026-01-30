import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { ChurnRiskCustomer } from "@/hooks/useChurnPrediction";
import { Info, AlertTriangle, Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { toast } from "sonner";

interface ChurnPredictionCardProps {
  customers: ChurnRiskCustomer[];
  stats: {
    highRisk: number;
    highRiskPct: number;
    mediumRisk: number;
    mediumRiskPct: number;
    lowRisk: number;
    lowRiskPct: number;
    highRiskRevenue: number;
  };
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

const getRiskBadgeClass = (level: "high" | "medium" | "low") => {
  switch (level) {
    case "high":
      return "bg-red-500/80 text-white";
    case "medium":
      return "bg-amber-500/80 text-white";
    case "low":
      return "bg-emerald-500/80 text-white";
  }
};

const getRiskLabel = (level: "high" | "medium" | "low") => {
  switch (level) {
    case "high":
      return "Alto";
    case "medium":
      return "Médio";
    case "low":
      return "Baixo";
  }
};

export function ChurnPredictionCard({ customers, stats, isLoading }: ChurnPredictionCardProps) {
  const [filter, setFilter] = useState<"all" | "high" | "medium" | "low">("all");

  const filteredCustomers = filter === "all" 
    ? customers.slice(0, 25)
    : customers.filter(c => c.riskLevel === filter).slice(0, 25);

  const handleExport = () => {
    const dataToExport = filter === "all" ? customers : customers.filter(c => c.riskLevel === filter);
    
    if (dataToExport.length === 0) {
      toast.error("Nenhum cliente para exportar");
      return;
    }

    const headers = ["Nome", "Email", "Score", "Risco", "Última Compra (dias)", "Pedidos", "Receita Total", "Dias Atrasado"];
    const rows = dataToExport.map(c => [
      c.customer_name || "",
      c.customer_email,
      c.riskScore.toString(),
      getRiskLabel(c.riskLevel),
      c.lastOrderDays.toString(),
      c.totalOrders.toString(),
      c.totalRevenue.toFixed(2),
      c.daysOverdue?.toString() || "—"
    ]);

    const csvContent = [
      headers.join(";"),
      ...rows.map(row => row.join(";"))
    ].join("\n");

    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `churn_risk_${filter}_${format(new Date(), "yyyy-MM-dd")}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(`${dataToExport.length} clientes exportados`);
  };

  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Predição de Churn</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-3">
            <div className="h-20 bg-muted rounded" />
            <div className="h-64 bg-muted rounded" />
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
              <AlertTriangle className="h-4 w-4 text-primary" />
              <CardTitle className="text-base font-medium">Predição de Churn</CardTitle>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className="h-4 w-4 text-foreground/40 cursor-help" />
                </TooltipTrigger>
                <TooltipContent side="right" className="max-w-sm text-sm">
                  <p className="font-medium mb-1">Score de Risco:</p>
                  <p>Calculado com base em recência, frequência e tempo desde última compra vs. histórico do cliente. Priorize ações de retenção para clientes de alto risco.</p>
                </TooltipContent>
              </Tooltip>
            </div>
            <Button variant="outline" size="sm" onClick={handleExport} className="h-8 text-xs gap-1.5">
              <Download className="h-3.5 w-3.5" />
              Exportar
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Summary Cards */}
          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={() => setFilter(filter === "high" ? "all" : "high")}
              className={cn(
                "p-3 rounded-lg border transition-all text-center",
                filter === "high" 
                  ? "bg-red-500/20 border-red-500" 
                  : "bg-red-500/10 border-red-500/30 hover:border-red-500/60"
              )}
            >
              <p className="text-xs text-foreground/60 mb-1">Alto Risco</p>
              <p className="text-2xl font-bold text-red-500 tabular-nums">{stats.highRisk}</p>
              <p className="text-xs text-red-400 tabular-nums">{stats.highRiskPct.toFixed(1)}%</p>
            </button>
            <button
              onClick={() => setFilter(filter === "medium" ? "all" : "medium")}
              className={cn(
                "p-3 rounded-lg border transition-all text-center",
                filter === "medium" 
                  ? "bg-amber-500/20 border-amber-500" 
                  : "bg-amber-500/10 border-amber-500/30 hover:border-amber-500/60"
              )}
            >
              <p className="text-xs text-foreground/60 mb-1">Médio Risco</p>
              <p className="text-2xl font-bold text-amber-500 tabular-nums">{stats.mediumRisk}</p>
              <p className="text-xs text-amber-400 tabular-nums">{stats.mediumRiskPct.toFixed(1)}%</p>
            </button>
            <button
              onClick={() => setFilter(filter === "low" ? "all" : "low")}
              className={cn(
                "p-3 rounded-lg border transition-all text-center",
                filter === "low" 
                  ? "bg-emerald-500/20 border-emerald-500" 
                  : "bg-emerald-500/10 border-emerald-500/30 hover:border-emerald-500/60"
              )}
            >
              <p className="text-xs text-foreground/60 mb-1">Baixo Risco</p>
              <p className="text-2xl font-bold text-emerald-500 tabular-nums">{stats.lowRisk}</p>
              <p className="text-xs text-emerald-400 tabular-nums">{stats.lowRiskPct.toFixed(1)}%</p>
            </button>
          </div>

          {/* Revenue at risk */}
          <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
            <p className="text-sm">
              <span className="font-medium text-red-500">⚠️ Receita em Risco:</span>{" "}
              <span className="text-foreground/80">
                Clientes de alto risco representam{" "}
                <strong className="tabular-nums">{formatCurrency(stats.highRiskRevenue)}</strong> em LTV acumulado.
              </span>
            </p>
          </div>

          {/* Table */}
          {filteredCustomers.length === 0 ? (
            <p className="text-sm text-foreground/50 text-center py-8">
              Nenhum cliente encontrado com esse filtro.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cliente</TableHead>
                    <TableHead className="text-center w-20">Score</TableHead>
                    <TableHead className="text-center w-20">Risco</TableHead>
                    <TableHead className="text-center w-24">Última Compra</TableHead>
                    <TableHead className="text-center w-16">Pedidos</TableHead>
                    <TableHead className="text-right w-28">LTV</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCustomers.map((customer) => (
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
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="text-sm font-bold tabular-nums">{customer.riskScore}</span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={cn(
                          "text-xs px-2 py-0.5 rounded-full",
                          getRiskBadgeClass(customer.riskLevel)
                        )}>
                          {getRiskLabel(customer.riskLevel)}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="text-sm tabular-nums">{customer.lastOrderDays}d</span>
                        {customer.daysOverdue && customer.daysOverdue > 0 && (
                          <span className="text-xs text-red-500 block tabular-nums">
                            +{customer.daysOverdue}d atrasado
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="text-sm tabular-nums">{customer.totalOrders}x</span>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="text-sm font-medium tabular-nums">
                          {formatCurrency(customer.totalRevenue)}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {filteredCustomers.length >= 25 && (
            <p className="text-xs text-foreground/50 text-center">
              Mostrando 25 de {filter === "all" ? customers.length : customers.filter(c => c.riskLevel === filter).length} clientes. Use Exportar para ver todos.
            </p>
          )}
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
