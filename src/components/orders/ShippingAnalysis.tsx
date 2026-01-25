import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Truck, Gift, TrendingUp, BarChart3, DollarSign } from "lucide-react";
import { OrdersSummary } from "@/hooks/useOrders";

interface ShippingAnalysisProps {
  summary: OrdersSummary;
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

export function ShippingAnalysis({ summary, isLoading }: ShippingAnalysisProps) {
  // Calculate metrics
  const freeShippingPct = summary.totalCaptured > 0 
    ? ((summary.freeShippingCount / summary.totalCaptured) * 100)
    : 0;
  
  const paidShippingCount = summary.totalCaptured - summary.freeShippingCount;
  
  const avgShippingCost = paidShippingCount > 0 
    ? summary.totalShipping / paidShippingCount
    : 0;
  
  const avgShippingPerOrder = summary.totalCaptured > 0
    ? summary.totalShipping / summary.totalCaptured
    : 0;

  const shippingShareOfRevenue = summary.revenueCaptured > 0
    ? (summary.totalShipping / summary.revenueCaptured) * 100
    : 0;

  const feesShareOfRevenue = summary.revenueCaptured > 0
    ? (summary.totalFees / summary.revenueCaptured) * 100
    : 0;

  const metrics = [
    {
      label: "Frete Médio",
      value: isLoading ? "-" : formatCurrency(avgShippingCost),
      subValue: "por pedido com frete",
      icon: Truck,
      color: "text-blue-400",
    },
    {
      label: "Frete Médio Geral",
      value: isLoading ? "-" : formatCurrency(avgShippingPerOrder),
      subValue: "incluindo frete grátis",
      icon: DollarSign,
      color: "text-emerald-400",
    },
    {
      label: "% Frete Grátis",
      value: isLoading ? "-" : `${freeShippingPct.toFixed(1)}%`,
      subValue: `${summary.freeShippingCount} de ${summary.totalCaptured} pedidos`,
      icon: Gift,
      color: "text-purple-400",
    },
    {
      label: "Frete / Receita",
      value: isLoading ? "-" : `${shippingShareOfRevenue.toFixed(1)}%`,
      subValue: "participação do frete",
      icon: BarChart3,
      color: "text-orange-400",
    },
    {
      label: "Taxas / Receita",
      value: isLoading ? "-" : `${feesShareOfRevenue.toFixed(1)}%`,
      subValue: "participação das taxas",
      icon: TrendingUp,
      color: "text-rose-400",
    },
  ];

  return (
    <Card className="bg-card/30 border-border mb-6">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-medium flex items-center gap-2">
          <Truck className="h-4 w-4 text-muted-foreground" />
          Análise de Frete e Taxas
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            return (
              <div key={metric.label} className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <Icon className={`h-3.5 w-3.5 ${metric.color}`} />
                  <span className="text-xs text-muted-foreground">{metric.label}</span>
                </div>
                <div className="text-xl font-bold tabular-nums">{metric.value}</div>
                <p className="text-[10px] text-muted-foreground">{metric.subValue}</p>
              </div>
            );
          })}
        </div>
        
        {/* Distribution bars */}
        <div className="mt-6 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Distribuição de Pedidos</span>
              <span className="text-muted-foreground">
                {paidShippingCount} com frete • {summary.freeShippingCount} grátis
              </span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden flex">
              <div 
                className="bg-blue-500 transition-all duration-500"
                style={{ width: `${100 - freeShippingPct}%` }}
              />
              <div 
                className="bg-purple-500 transition-all duration-500"
                style={{ width: `${freeShippingPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-blue-500" /> 
                Com frete ({(100 - freeShippingPct).toFixed(1)}%)
              </span>
              <span className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-purple-500" />
                Frete grátis ({freeShippingPct.toFixed(1)}%)
              </span>
            </div>
          </div>
          
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Composição dos Custos</span>
              <span className="text-muted-foreground">
                {formatCurrency(summary.totalShipping)} frete • {formatCurrency(summary.totalFees)} taxas
              </span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden flex">
              <div 
                className="bg-blue-500 transition-all duration-500"
                style={{ width: `${shippingShareOfRevenue}%` }}
              />
              <div 
                className="bg-rose-500 transition-all duration-500"
                style={{ width: `${feesShareOfRevenue}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-blue-500" /> 
                Frete ({shippingShareOfRevenue.toFixed(1)}% da receita)
              </span>
              <span className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-rose-500" />
                Taxas ({feesShareOfRevenue.toFixed(1)}% da receita)
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
