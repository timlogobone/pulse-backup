import React, { useState, useMemo } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePlanningData, useMonthlyExecuted } from "@/hooks/usePlanningData";
import { useMonthDrivers, MonthDriver, calculateMetricsFromDrivers } from "@/hooks/useMonthDrivers";
import { useManualKpi } from "@/hooks/useManualKpi";
import { useAccount } from "@/contexts/AccountContext";
import { PlanningInsightsCard } from "@/components/planning/PlanningInsightsCard";
import { PlanningFilters } from "@/components/planning/PlanningFilters";
import { MetricDriversRow } from "@/components/planning/MetricDriversRow";
import { RevenueProjectionChart, ChartDataPoint, ChartMetricKey } from "@/components/planning/RevenueProjectionChart";
import { PlanningDataTable } from "@/components/planning/PlanningDataTable";
import { ExecutedDataTable } from "@/components/planning/ExecutedDataTable";
import { HistoricalPlanningSection } from "@/components/planning/HistoricalPlanningSection";
import { PlanningImageImport } from "@/components/planning/PlanningImageImport";
import { Button } from "@/components/ui/button";
import { Loader2, ImageUp } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { MONTH_NAMES } from "@/lib/constants";

export default function PlanningPage() {
  const { currentAccount } = useAccount();
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [viewMode, setViewMode] = useState<"planned" | "executed" | "compare">("planned");
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [showImageImport, setShowImageImport] = useState(false);
  
  // Chart state
  const [chartMetric, setChartMetric] = useState<ChartMetricKey>("revenue_captured");
  const [chartMonthRange, setChartMonthRange] = useState<[number, number]>([1, 12]);

  const years = [currentYear - 1, currentYear, currentYear + 1];

  const {
    drivers,
    targets,
    planningRows,
    totals,
    historical,
    isLoading: isPlanningLoading,
  } = usePlanningData(selectedYear);

  const {
    data: monthDrivers,
    updateDriver,
    bulkSave,
    isLoading: isDriversLoading,
  } = useMonthDrivers(selectedYear);

  // Fetch historical drivers from previous year for YoY comparison
  const { data: previousYearDrivers } = useMonthDrivers(selectedYear - 1);

  // Fetch executed data for the selected year and previous year (for YoY)
  const { data: executedData, isLoading: isExecutedLoading } = useMonthlyExecuted(selectedYear);
  const { data: previousYearExecutedData } = useMonthlyExecuted(selectedYear - 1);

  // Fetch manual KPI data
  const { dataByMonth: manualData, updateManualKpi, isLoading: isManualLoading } = useManualKpi(selectedYear);

  const isLoading = isPlanningLoading || isDriversLoading || isExecutedLoading || isManualLoading;

  // Get selected month driver data
  const selectedMonthDriver = monthDrivers?.find((d) => d.month === selectedMonth) || null;
  const selectedMonthMetrics = selectedMonthDriver 
    ? calculateMetricsFromDrivers(selectedMonthDriver)
    : null;

  // Transform executed data into the format expected by ExecutedDataTable
  const executedDataByMonth = useMemo(() => {
    if (!executedData) return {};
    
    const result: Record<number, {
      revenue?: number;
      revenue_captured?: number;
      orders_captured?: number;
      orders_approved?: number;
      orders_paid?: number;
      spend?: number;
      sessions?: number;
      sessions_media?: number;
      sessions_organic?: number;
      conv_rate?: number;
      approval_rate?: number;
      avg_ticket?: number;
      roas?: number;
      cps?: number;
      cps_media?: number;
      days_with_data?: number;
      last_day_with_data?: number;
    }> = {};

    executedData.forEach((item) => {
      if (item.month) {
        result[item.month] = {
          revenue: item.revenue || undefined,
          revenue_captured: (item as any).revenue_captured || item.revenue || undefined,
          orders_captured: (item as any).orders_captured || item.orders_approved || undefined,
          orders_approved: item.orders_approved || undefined,
          orders_paid: item.orders_paid || undefined,
          spend: item.spend || undefined,
          sessions: item.sessions || undefined,
          sessions_media: (item as any).sessions_media || undefined,
          sessions_organic: item.sessions && (item as any).sessions_media != null
            ? Math.max(0, (item.sessions || 0) - ((item as any).sessions_media || 0))
            : undefined,
          conv_rate: item.conv_rate || undefined,
          approval_rate: item.approval_rate || undefined,
          avg_ticket: item.avg_ticket || undefined,
          roas: item.roas || undefined,
          cps: item.cps || undefined,
          cps_media: (item as any).cps_media || undefined,
          days_with_data: (item as any).days_with_data || undefined,
          last_day_with_data: (item as any).last_day_with_data || undefined,
        };
      }
    });

    return result;
  }, [executedData]);

  // Transform previous year executed data for YoY comparison in Atingimento
  const previousYearExecutedByMonth = useMemo(() => {
    if (!previousYearExecutedData) return {};
    const result: Record<number, { revenue_captured?: number }> = {};
    previousYearExecutedData.forEach((item) => {
      if (item.month) {
        result[item.month] = {
          revenue_captured: (item as any).revenue_captured || item.revenue || undefined,
        };
      }
    });
    return result;
  }, [previousYearExecutedData]);

  // Transform planned data for variance comparison
  const plannedDataByMonth = useMemo(() => {
    if (!monthDrivers) return {};
    
    const result: Record<number, {
      revenue?: number;
      revenue_captured?: number;
      orders?: number;
      orders_captured?: number;
      spend?: number;
      sessions?: number;
      sessions_media?: number;
      sessions_organic?: number;
      cps_media?: number;
      approval_rate?: number;
      retention_rate?: number;
    }> = {};

    monthDrivers.forEach((driver) => {
      const metrics = calculateMetricsFromDrivers(driver);
      result[driver.month] = {
        revenue: metrics.revenue_billed || undefined,
        revenue_captured: metrics.revenue_captured || undefined,
        orders: metrics.orders_captured || undefined,
        orders_captured: metrics.orders_captured || undefined,
        spend: metrics.spend_total || undefined,
        sessions: metrics.sessions_total || undefined,
        sessions_media: metrics.sessions_media || undefined,
        sessions_organic: driver.sessions_organic || undefined,
        cps_media: driver.cps_media || undefined,
        approval_rate: driver.approval_rate || undefined,
        retention_rate: driver.retention_rate || undefined,
      };
    });

    return result;
  }, [monthDrivers]);

  // Build chart data from monthDrivers and executedData
  const chartData: ChartDataPoint[] = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const month = i + 1;
      const driver = monthDrivers?.find((d) => d.month === month);
      const executed = executedDataByMonth[month];
      const planned = driver ? calculateMetricsFromDrivers(driver) : null;

      return {
        month,
        monthName: MONTH_NAMES[i],
        planned: {
          revenue_captured: planned?.revenue_captured || 0,
          revenue_billed: planned?.revenue_billed || 0,
          orders_captured: planned?.orders_captured || 0,
          orders_billed: planned?.orders_billed || 0,
          spend_total: planned?.spend_total || 0,
          sessions_total: planned?.sessions_total || 0,
          roas_captured: planned?.roas_captured || 0,
          roas_billed: planned?.roas_billed || 0,
        },
        executed: {
          revenue_captured: executed?.revenue_captured || 0,
          revenue_billed: executed?.revenue || 0,
          orders_captured: executed?.orders_captured || 0,
          orders_billed: executed?.orders_paid || 0,
          spend_total: executed?.spend || 0,
          sessions_total: executed?.sessions || 0,
          roas_captured: executed?.roas || 0,
          roas_billed: executed?.roas || 0,
        },
      };
    });
  }, [monthDrivers, executedDataByMonth]);

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <PageHeader 
        title="Planejamento Anual" 
        description="Configure drivers e metas para o ano"
      >
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowImageImport(true)}>
            <ImageUp className="h-4 w-4 mr-1" />
            Importar Imagem
          </Button>
          <Select value={selectedYear.toString()} onValueChange={(v) => setSelectedYear(parseInt(v))}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {years.map((year) => (
                <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </PageHeader>

      <div className="space-y-6">
        {/* AI Insights */}
        <PlanningInsightsCard 
          monthDrivers={monthDrivers || null}
          executedData={executedDataByMonth}
          year={selectedYear}
          segment={currentAccount?.segment}
          historicalDrivers={previousYearDrivers || null}
        />

        {/* Filters with Month Selector */}
        <PlanningFilters
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          selectedMonth={selectedMonth}
          onMonthChange={setSelectedMonth}
        />

        {/* Metric Drivers Row - Shows selected month data */}
        <MetricDriversRow
          monthDriver={selectedMonthDriver}
          calculatedMetrics={selectedMonthMetrics}
          selectedMonth={selectedMonth}
        />

        {/* Revenue Chart */}
        <RevenueProjectionChart 
          data={chartData} 
          viewMode={viewMode}
          selectedMetric={chartMetric}
          onMetricChange={setChartMetric}
          monthRange={chartMonthRange}
          onMonthRangeChange={setChartMonthRange}
        />

        {/* Section Divider */}
        <div className="flex items-center gap-4">
          <Separator className="flex-1" />
          <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
            Dados do Ano
          </span>
          <Separator className="flex-1" />
        </div>

        {/* Section 1: ATINGIMENTO (Executed Data) - with variance comparison */}
        <ExecutedDataTable
          executedData={executedDataByMonth}
          plannedData={plannedDataByMonth}
          manualData={manualData}
          onUpdateManualKpi={updateManualKpi}
          title="Atingimento"
          year={selectedYear}
          showVariance={true}
          previousYearExecutedData={previousYearExecutedByMonth}
        />

        {/* Section 2: PLANEJAMENTO (Planning Data) */}
        <PlanningDataTable
          monthDrivers={monthDrivers || []}
          onUpdateDriver={updateDriver}
          historicalDrivers={previousYearDrivers || undefined}
          viewMode={viewMode}
          title={`Planejamento ${selectedYear}`}
          isEditable={true}
        />

        {/* Section 3: Historical Data */}
        <HistoricalPlanningSection 
          historical={historical} 
          currentYear={selectedYear} 
        />
      </div>

      <PlanningImageImport
        open={showImageImport}
        onOpenChange={setShowImageImport}
        onConfirm={(drivers) => bulkSave(drivers)}
        existingDrivers={monthDrivers || undefined}
      />
    </AppLayout>
  );
}
