import React, { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OverviewMetricsGrid } from "@/components/overview/OverviewMetricsGrid";
import { OverviewCharts } from "@/components/overview/OverviewCharts";
import { CustomerAnalysisSection } from "@/components/overview/CustomerAnalysisSection";
import { BreakdownPieCharts } from "@/components/overview/BreakdownPieCharts";
import { ProductTables } from "@/components/overview/ProductTables";
import { useOverviewMetrics } from "@/hooks/useOverviewMetrics";
import { useOverviewCharts } from "@/hooks/useOverviewCharts";
import { useCustomerAnalysis } from "@/hooks/useCustomerAnalysis";
import { useBreakdownAnalysis } from "@/hooks/useBreakdownAnalysis";
import { useProductAnalysis } from "@/hooks/useProductAnalysis";
import { useApp } from "@/contexts/AppContext";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format, subMonths, addMonths } from "date-fns";
import { ptBR } from "date-fns/locale";

const TABS = [
  { value: "analises-gerais", label: "Análises Gerais", enabled: true },
  { value: "arvore-kpi", label: "Árvore do KPI", enabled: false },
  { value: "vendas", label: "Vendas", enabled: false },
  { value: "trafego", label: "Tráfego do Site", enabled: false },
  { value: "frete", label: "Frete", enabled: false },
  { value: "ads", label: "ADS", enabled: false },
  { value: "analise-clientes", label: "Análise de Clientes", enabled: false },
  { value: "analise-cupom", label: "Análise de Cupom", enabled: false },
];

export default function OverviewPage() {
  const { currentAccount } = useApp();
  const today = new Date();
  const [selectedDate, setSelectedDate] = useState(today);
  
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth() + 1;

  // Fetch all data
  const { data: metrics, isLoading: metricsLoading } = useOverviewMetrics(year, month);
  const { data: chartData, isLoading: chartsLoading } = useOverviewCharts(year, month);
  const { data: customerData, isLoading: customerLoading } = useCustomerAnalysis(year, month);
  const { data: breakdownData, isLoading: breakdownLoading } = useBreakdownAnalysis(year, month);
  const { data: productData, isLoading: productLoading } = useProductAnalysis(year, month);

  const handlePrevMonth = () => {
    setSelectedDate(subMonths(selectedDate, 1));
  };

  const handleNextMonth = () => {
    const next = addMonths(selectedDate, 1);
    if (next <= today) {
      setSelectedDate(next);
    }
  };

  const isCurrentMonth = selectedDate.getMonth() === today.getMonth() && 
                         selectedDate.getFullYear() === today.getFullYear();

  return (
    <AppLayout>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <PageHeader 
          title="Visão Geral" 
          description={currentAccount?.name || ""} 
        />
        
        {/* Month Selector */}
        <div className="flex items-center gap-2 bg-muted/30 rounded-lg p-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={handlePrevMonth}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2 px-3 py-1.5 min-w-[140px] justify-center">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium capitalize">
              {format(selectedDate, "MMMM yyyy", { locale: ptBR })}
            </span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={handleNextMonth}
            disabled={isCurrentMonth}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Tabs defaultValue="analises-gerais" className="space-y-6">
        <div className="overflow-x-auto -mx-4 px-4 pb-2">
          <TabsList className="inline-flex h-10 w-auto min-w-full lg:min-w-0">
            {TABS.map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                disabled={!tab.enabled}
                className="whitespace-nowrap data-[disabled]:opacity-40"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="analises-gerais" className="space-y-6">
          {/* Metrics Grid - 4 rows x 6 columns */}
          <OverviewMetricsGrid metrics={metrics || null} isLoading={metricsLoading} />
          
          {/* Main Charts */}
          <OverviewCharts data={chartData} isLoading={chartsLoading} />
          
          {/* Customer Analysis */}
          <CustomerAnalysisSection data={customerData} isLoading={customerLoading} />
          
          {/* Breakdown Pie Charts */}
          <BreakdownPieCharts data={breakdownData} isLoading={breakdownLoading} />
          
          {/* Product Tables */}
          <ProductTables data={productData} isLoading={productLoading} />
        </TabsContent>

        {/* Placeholder for future tabs */}
        <TabsContent value="arvore-kpi">
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            Em breve: Árvore do KPI
          </div>
        </TabsContent>
        
        <TabsContent value="vendas">
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            Em breve: Análise de Vendas
          </div>
        </TabsContent>
        
        <TabsContent value="trafego">
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            Em breve: Tráfego do Site
          </div>
        </TabsContent>
        
        <TabsContent value="frete">
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            Em breve: Análise de Frete
          </div>
        </TabsContent>
        
        <TabsContent value="ads">
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            Em breve: Performance de ADS
          </div>
        </TabsContent>
        
        <TabsContent value="analise-clientes">
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            Em breve: Análise de Clientes Detalhada
          </div>
        </TabsContent>
        
        <TabsContent value="analise-cupom">
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            Em breve: Análise de Cupom Detalhada
          </div>
        </TabsContent>
      </Tabs>
    </AppLayout>
  );
}
