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


import { SalesTab } from "@/components/sales";
import { TrafficTab } from "@/components/traffic";
import { ContextualInsightsCard } from "@/components/overview/ContextualInsightsCard";
import { useOverviewMetrics } from "@/hooks/useOverviewMetrics";
import { useMonthlyTrends } from "@/hooks/useMonthlyTrends";
import { useOverviewCharts } from "@/hooks/useOverviewCharts";
import { useCustomerAnalysis } from "@/hooks/useCustomerAnalysis";
import { useCustomerTrend } from "@/hooks/useCustomerTrend";
import { useBreakdownAnalysis } from "@/hooks/useBreakdownAnalysis";
import { useProductAnalysis } from "@/hooks/useProductAnalysis";
import { useApp } from "@/contexts/AppContext";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Calendar as CalendarIcon } from "lucide-react";
import { subDays, subMonths, format, startOfMonth, startOfYear, differenceInDays, getDaysInMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { DateRange } from "react-day-picker";

// Simplified tabs: only core functional views (removed placeholders to reduce confusion)
const TABS = [
  { value: "analises-gerais", label: "Análises Gerais", enabled: true },
  { value: "vendas", label: "Vendas", enabled: true },
  { value: "trafego", label: "Tráfego", enabled: true },
  { value: "resumo-12m", label: "Resumo 12 Meses", enabled: true },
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
  { value: "none", label: "Não comparar" },
  { value: "equivalent_period", label: "VS Período Equivalente" },
  { value: "same_period_last_month", label: "VS Mesmo Período Mês Anterior" },
  { value: "same_period_last_year", label: "VS Mesmo Período Ano Anterior" },
  { value: "avg_mtd", label: "VS Média Diária MTD" },
  { value: "avg_ytd", label: "VS Média Diária YTD" },
];

type ComparisonType = "none" | "equivalent_period" | "same_period_last_month" | "same_period_last_year" | "avg_mtd" | "avg_ytd";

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

export interface ComparisonPeriod {
  start: Date;
  end: Date;
  label: string;
  normalize?: boolean;
  selectedDays?: number;
}

function getComparisonPeriod(startDate: Date, endDate: Date, type: ComparisonType): ComparisonPeriod | null {
  const daysDiff = differenceInDays(endDate, startDate) + 1;
  
  switch (type) {
    case "none":
      return null;
    
    case "equivalent_period": {
      const equivEnd = subDays(startDate, 1);
      const equivStart = subDays(equivEnd, daysDiff - 1);
      return { start: equivStart, end: equivEnd, label: "VS Período Equivalente" };
    }
    
    case "same_period_last_month": {
      const prevStart = subMonths(startDate, 1);
      const prevEnd = subMonths(endDate, 1);
      return { start: prevStart, end: prevEnd, label: "VS Mês Anterior" };
    }
    
    case "same_period_last_year": {
      const prevStart = subMonths(startDate, 12);
      const prevEnd = subMonths(endDate, 12);
      return { start: prevStart, end: prevEnd, label: "VS Ano Anterior" };
    }
    
    case "avg_mtd": {
      const today = new Date();
      const mtdStart = startOfMonth(today);
      return { 
        start: mtdStart, 
        end: today, 
        label: "VS Média MTD",
        normalize: true,
        selectedDays: daysDiff,
      };
    }
    
    case "avg_ytd": {
      const today = new Date();
      const ytdStart = startOfYear(today);
      return { 
        start: ytdStart, 
        end: today, 
        label: "VS Média YTD",
        normalize: true,
        selectedDays: daysDiff,
      };
    }
    
    default:
      return null;
  }
}

export default function OverviewPage() {
  const { currentAccount } = useApp();
  const [periodType, setPeriodType] = useState<string>("current_month");
  const [comparisonType, setComparisonType] = useState<ComparisonType>("equivalent_period");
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
    comparisonPeriod?.start ?? null,
    comparisonPeriod?.end ?? null,
    comparisonPeriod?.label ?? null,
    comparisonPeriod?.normalize ? comparisonPeriod.selectedDays : undefined
  );
  
  const { data: chartData, isLoading: chartsLoading } = useOverviewCharts(
    startDate,
    endDate,
    comparisonPeriod?.start ?? null,
    comparisonPeriod?.end ?? null,
    comparisonPeriod?.normalize ? comparisonPeriod.selectedDays : undefined
  );
  
  // Pass startDate/endDate to hooks (refactored to accept Date objects)
  const { data: customerData, isLoading: customerLoading } = useCustomerAnalysis(startDate, endDate);
  const { data: customerTrendData, isLoading: customerTrendLoading } = useCustomerTrend();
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
            <SelectTrigger className="w-[280px] bg-muted/30">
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
            accountName={(currentAccount as any)?.name}
          />
          
          {/* Metrics Grid - 4 rows x 6 columns */}
          <OverviewMetricsGrid 
            metrics={metrics || null} 
            isLoading={metricsLoading} 
            comparisonLabel={comparisonPeriod?.label ?? null}
          />
          
          {/* Main Charts */}
          <OverviewCharts data={chartData} isLoading={chartsLoading} comparisonLabel={comparisonPeriod?.label ?? null} />
          
          {/* Comparison Charts - Side by Side */}
          {comparisonPeriod && (
            <OverviewComparisonCharts data={chartData} isLoading={chartsLoading} comparisonLabel={comparisonPeriod.label} />
          )}
          
          {/* Customer Analysis */}
          <CustomerAnalysisSection data={customerData} isLoading={customerLoading} trendData={customerTrendData} trendLoading={customerTrendLoading} />
          
          {/* Breakdown Pie Charts */}
          <BreakdownPieCharts data={breakdownData} isLoading={breakdownLoading} />
          
          {/* Product Tables */}
          <ProductTables data={productData} isLoading={productLoading} />
        </TabsContent>

        {/* Vendas Tab */}
        <TabsContent value="vendas" className="space-y-6">
          <SalesTab
            startDate={startDate}
            endDate={endDate}
            compStartDate={comparisonPeriod?.start ?? null}
            compEndDate={comparisonPeriod?.end ?? null}
            comparisonLabel={comparisonPeriod?.label ?? null}
          />
        </TabsContent>
        
        {/* Tráfego Tab */}
        <TabsContent value="trafego" className="space-y-6">
          <TrafficTab
            startDate={startDate}
            endDate={endDate}
            compStartDate={comparisonPeriod?.start ?? null}
            compEndDate={comparisonPeriod?.end ?? null}
            comparisonLabel={comparisonPeriod?.label ?? null}
          />
        </TabsContent>

        {/* Resumo 12 Meses Tab */}
        <TabsContent value="resumo-12m" className="space-y-6">
          <MonthlyTrendsSection data={monthlyTrendsData} isLoading={monthlyTrendsLoading} />
        </TabsContent>

      </Tabs>
    </AppLayout>
  );
}
