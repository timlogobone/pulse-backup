import React, { useState, useMemo } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OverviewMetricsGrid } from "@/components/overview/OverviewMetricsGrid";
import { OverviewCharts } from "@/components/overview/OverviewCharts";
import { OverviewComparisonCharts } from "@/components/overview/OverviewComparisonCharts";
import { CustomerAnalysisSection } from "@/components/overview/CustomerAnalysisSection";
import { BreakdownPieCharts } from "@/components/overview/BreakdownPieCharts";
import { ProductTables } from "@/components/overview/ProductTables";
import { MonthlyTrendsSection } from "@/components/overview/MonthlyTrendsSection";
import { OrdersAboveValueTable } from "@/components/overview/OrdersAboveValueTable";
import { SalesTab } from "@/components/sales";
import { TrafficTab } from "@/components/traffic";
import { ContextualInsightsCard } from "@/components/overview/ContextualInsightsCard";
import { useOverviewMetrics } from "@/hooks/useOverviewMetrics";
import { useMonthlyTrends } from "@/hooks/useMonthlyTrends";
import { useOverviewCharts } from "@/hooks/useOverviewCharts";
import { useCustomerAnalysis } from "@/hooks/useCustomerAnalysis";
import { useBreakdownAnalysis } from "@/hooks/useBreakdownAnalysis";
import { useProductAnalysis } from "@/hooks/useProductAnalysis";
import { useApp } from "@/contexts/AppContext";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Calendar as CalendarIcon } from "lucide-react";
import { subDays, subMonths, format, startOfMonth, endOfMonth, startOfYear, differenceInDays, getDaysInMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { DateRange } from "react-day-picker";

const TABS = [
  { value: "analises-gerais", label: "Análises Gerais", enabled: true },
  { value: "resumo-12m", label: "Resumo 12 Meses", enabled: true },
  { value: "vendas", label: "Vendas", enabled: true },
  { value: "arvore-kpi", label: "Árvore do KPI", enabled: false },
  { value: "trafego", label: "Tráfego do Site", enabled: true },
  { value: "frete", label: "Frete", enabled: false },
  { value: "ads", label: "ADS", enabled: false },
  { value: "analise-clientes", label: "Análise de Clientes", enabled: false },
  { value: "analise-cupom", label: "Análise de Cupom", enabled: false },
];

const PERIOD_OPTIONS = [
  { value: "today", label: "Hoje" },
  { value: "yesterday", label: "Ontem" },
  { value: "last7days", label: "Últimos 7 dias" },
  { value: "last14days", label: "Últimos 14 dias" },
  { value: "current_month", label: "Mês Atual" },
  { value: "last30days", label: "Último mês" },
  { value: "last6months", label: "Últimos 6 meses" },
  { value: "last12months", label: "Últimos 12 meses" },
  { value: "custom", label: "Personalizado" },
];

const COMPARISON_OPTIONS = [
  { value: "mtd", label: "VS MTD" },
  { value: "last_month", label: "VS Mês Passado" },
  { value: "ytd", label: "VS YTD" },
  { value: "equivalent_period", label: "VS Período Equivalente" },
];

type ComparisonType = "mtd" | "last_month" | "ytd" | "equivalent_period";

function getDateRange(period: string) {
  const today = new Date();
  let startDate: Date;
  let endDate: Date = today;
  
  switch (period) {
    case "today":
      startDate = today;
      break;
    case "yesterday":
      startDate = subDays(today, 1);
      endDate = subDays(today, 1);
      break;
    case "last7days":
      startDate = subDays(today, 6);
      break;
    case "last14days":
      startDate = subDays(today, 13);
      break;
    case "current_month":
      startDate = startOfMonth(today);
      break;
    case "last30days":
      startDate = subDays(today, 29);
      break;
    case "last6months":
      startDate = subMonths(today, 6);
      break;
    case "last12months":
      startDate = subMonths(today, 12);
      break;
    default:
      startDate = subDays(today, 29);
  }
  
  return { startDate, endDate };
}

function getComparisonPeriod(startDate: Date, endDate: Date, type: ComparisonType) {
  const daysDiff = differenceInDays(endDate, startDate) + 1;
  
  switch (type) {
    case "mtd":
      // Compare with same days of previous month
      const prevMonthStart = subMonths(startOfMonth(startDate), 1);
      const currentDay = endDate.getDate();
      const prevMonthEnd = new Date(prevMonthStart.getFullYear(), prevMonthStart.getMonth(), currentDay);
      return { start: prevMonthStart, end: prevMonthEnd, label: "VS MTD" };
    
    case "last_month":
      // Compare with entire previous month
      const lastMonthStart = subMonths(startOfMonth(startDate), 1);
      const lastMonthEnd = endOfMonth(lastMonthStart);
      return { start: lastMonthStart, end: lastMonthEnd, label: "VS Mês Passado" };
    
    case "ytd":
      // Compare with same period last year
      const ytdStart = subMonths(startDate, 12);
      const ytdEnd = subMonths(endDate, 12);
      return { start: ytdStart, end: ytdEnd, label: "VS YTD" };
    
    case "equivalent_period":
      // Immediately previous equivalent period
      const equivEnd = subDays(startDate, 1);
      const equivStart = subDays(equivEnd, daysDiff - 1);
      return { start: equivStart, end: equivEnd, label: "VS Período Equivalente" };
    
    default:
      return { start: subMonths(startDate, 1), end: subMonths(endDate, 1), label: "VS MTD" };
  }
}

export default function OverviewPage() {
  const { currentAccount } = useApp();
  const [periodType, setPeriodType] = useState<string>("current_month");
  const [comparisonType, setComparisonType] = useState<ComparisonType>("mtd");
  const [customDateRange, setCustomDateRange] = useState<DateRange | undefined>(undefined);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  // Calculate date range based on period type or custom range
  const { startDate, endDate } = useMemo(() => {
    if (periodType === "custom" && customDateRange?.from) {
      return { 
        startDate: customDateRange.from, 
        endDate: customDateRange.to || customDateRange.from 
      };
    }
    return getDateRange(periodType);
  }, [periodType, customDateRange]);

  const comparisonPeriod = useMemo(
    () => getComparisonPeriod(startDate, endDate, comparisonType),
    [startDate, endDate, comparisonType]
  );

  // Handle period type change
  const handlePeriodChange = (value: string) => {
    setPeriodType(value);
    if (value === "custom") {
      setIsCalendarOpen(true);
    }
  };

  // Handle custom date selection
  const handleCustomDateSelect = (range: DateRange | undefined) => {
    setCustomDateRange(range);
    if (range?.from && range?.to) {
      setIsCalendarOpen(false);
    }
  };

  // Fetch all data with flexible date ranges
  const { data: metrics, isLoading: metricsLoading } = useOverviewMetrics(
    startDate,
    endDate,
    comparisonPeriod.start,
    comparisonPeriod.end,
    comparisonPeriod.label
  );
  
  const { data: chartData, isLoading: chartsLoading } = useOverviewCharts(
    startDate,
    endDate,
    comparisonPeriod.start,
    comparisonPeriod.end
  );
  
  // Pass startDate/endDate to hooks (refactored to accept Date objects)
  const { data: customerData, isLoading: customerLoading } = useCustomerAnalysis(startDate, endDate);
  const { data: breakdownData, isLoading: breakdownLoading } = useBreakdownAnalysis(startDate, endDate);
  const { data: productData, isLoading: productLoading } = useProductAnalysis(startDate, endDate);
  const { data: monthlyTrendsData, isLoading: monthlyTrendsLoading } = useMonthlyTrends();

  // Format period label for display
  const periodLabel = useMemo(() => {
    if (periodType === "custom" && customDateRange?.from) {
      const fromStr = format(customDateRange.from, "dd/MM/yy", { locale: ptBR });
      const toStr = customDateRange.to 
        ? format(customDateRange.to, "dd/MM/yy", { locale: ptBR }) 
        : fromStr;
      return `${fromStr} - ${toStr}`;
    }
    return PERIOD_OPTIONS.find(p => p.value === periodType)?.label || periodType;
  }, [periodType, customDateRange]);

  // Prepare data for AI Insights Card
  const insightsYear = startDate.getFullYear();
  const insightsMonth = startDate.getMonth() + 1;
  const insightsCurrentDay = endDate.getDate();
  const insightsDaysInMonth = getDaysInMonth(endDate);

  const mtdTotals = {
    revenue: metrics?.revenueApproved?.value || 0,
    spend: metrics?.totalSpend?.value || 0,
    sessions: metrics?.sessions?.value || 0,
    orders: metrics?.ordersInvoiced?.value || 0,
    roas: metrics?.roasInvoiced?.value || null,
    cps: metrics?.cps?.value || null,
    convRate: metrics?.conversionRate?.value || null,
    ticket: metrics?.avgTicketApproved?.value || null,
  };

  return (
    <AppLayout>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <PageHeader 
          title="Visão Geral" 
          description={currentAccount?.name || ""} 
        />
        
        {/* Period & Comparison Selectors */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Period Selector */}
          <Select value={periodType} onValueChange={handlePeriodChange}>
            <SelectTrigger className="w-[180px] bg-muted/30">
              <CalendarIcon className="h-4 w-4 mr-2 text-muted-foreground" />
              <SelectValue placeholder={periodLabel} />
            </SelectTrigger>
            <SelectContent>
              {PERIOD_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Custom Date Range Picker */}
          {periodType === "custom" && (
            <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-[240px] justify-start text-left font-normal bg-muted/30",
                    !customDateRange?.from && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {customDateRange?.from ? (
                    customDateRange.to ? (
                      <>
                        {format(customDateRange.from, "dd/MM/yy")} - {format(customDateRange.to, "dd/MM/yy")}
                      </>
                    ) : (
                      format(customDateRange.from, "dd/MM/yy")
                    )
                  ) : (
                    <span>Selecione as datas</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <CalendarComponent
                  initialFocus
                  mode="range"
                  defaultMonth={customDateRange?.from}
                  selected={customDateRange}
                  onSelect={handleCustomDateSelect}
                  numberOfMonths={2}
                  locale={ptBR}
                  className={cn("p-3 pointer-events-auto")}
                />
              </PopoverContent>
            </Popover>
          )}
          
          {/* Comparison Selector */}
          <Select value={comparisonType} onValueChange={(v) => setComparisonType(v as ComparisonType)}>
            <SelectTrigger className="w-[200px] bg-muted/30">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COMPARISON_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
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
          {/* Contextual AI Insights Card */}
          <ContextualInsightsCard
            context="overview"
            year={insightsYear}
            month={insightsMonth}
            currentDay={insightsCurrentDay}
            daysInMonth={insightsDaysInMonth}
            mtdData={mtdTotals}
            segment={(currentAccount as any)?.segment}
          />
          
          {/* Metrics Grid - 4 rows x 6 columns */}
          <OverviewMetricsGrid 
            metrics={metrics || null} 
            isLoading={metricsLoading} 
            comparisonLabel={comparisonPeriod.label}
          />
          
          {/* Main Charts */}
          <OverviewCharts data={chartData} isLoading={chartsLoading} comparisonLabel={comparisonPeriod.label} />
          
          {/* Comparison Charts - Side by Side */}
          <OverviewComparisonCharts data={chartData} isLoading={chartsLoading} comparisonLabel={comparisonPeriod.label} />
          
          {/* Customer Analysis */}
          <CustomerAnalysisSection data={customerData} isLoading={customerLoading} />
          
          {/* Breakdown Pie Charts */}
          <BreakdownPieCharts data={breakdownData} isLoading={breakdownLoading} />
          
          {/* Product Tables */}
          <ProductTables data={productData} isLoading={productLoading} />
        </TabsContent>

        {/* Resumo 12 Meses Tab */}
        <TabsContent value="resumo-12m" className="space-y-6">
          <MonthlyTrendsSection data={monthlyTrendsData} isLoading={monthlyTrendsLoading} />
          <OrdersAboveValueTable />
        </TabsContent>

        {/* Placeholder for future tabs */}
        <TabsContent value="arvore-kpi">
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            Em breve: Árvore do KPI
          </div>
        </TabsContent>
        
        <TabsContent value="vendas" className="space-y-6">
          <SalesTab
            startDate={startDate}
            endDate={endDate}
            compStartDate={comparisonPeriod.start}
            compEndDate={comparisonPeriod.end}
            comparisonLabel={comparisonPeriod.label}
          />
        </TabsContent>
        
        <TabsContent value="trafego" className="space-y-6">
          <TrafficTab
            startDate={startDate}
            endDate={endDate}
            compStartDate={comparisonPeriod.start}
            compEndDate={comparisonPeriod.end}
            comparisonLabel={comparisonPeriod.label}
          />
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
