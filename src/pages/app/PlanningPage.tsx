import React, { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePlanningData } from "@/hooks/usePlanningData";
import { useMonthDrivers, MonthDriver, calculateMetricsFromDrivers } from "@/hooks/useMonthDrivers";
import { PlanningInsightsCard } from "@/components/planning/PlanningInsightsCard";
import { PlanningFilters } from "@/components/planning/PlanningFilters";
import { MetricDriversRow } from "@/components/planning/MetricDriversRow";
import { RevenueProjectionChart } from "@/components/planning/RevenueProjectionChart";
import { PlanningDataTable } from "@/components/planning/PlanningDataTable";
import { HistoricalPlanningSection } from "@/components/planning/HistoricalPlanningSection";
import { Loader2 } from "lucide-react";

export default function PlanningPage() {
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [viewMode, setViewMode] = useState<"planned" | "executed" | "compare">("planned");
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);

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
    isLoading: isDriversLoading,
  } = useMonthDrivers(selectedYear);

  const isLoading = isPlanningLoading || isDriversLoading;

  // Get selected month driver data
  const selectedMonthDriver = monthDrivers?.find((d) => d.month === selectedMonth) || null;
  const selectedMonthMetrics = selectedMonthDriver 
    ? calculateMetricsFromDrivers(selectedMonthDriver)
    : null;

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
      </PageHeader>

      <div className="space-y-6">
        {/* AI Insights */}
        <PlanningInsightsCard 
          drivers={drivers} 
          targets={targets} 
          year={selectedYear} 
        />

        {/* Filters with Month Selector */}
        <PlanningFilters
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          selectedMonth={selectedMonth}
          onMonthChange={setSelectedMonth}
        />

        {/* Revenue Chart */}
        <RevenueProjectionChart data={planningRows} viewMode={viewMode} />

        {/* Metric Drivers Row - Shows selected month data */}
        <MetricDriversRow
          monthDriver={selectedMonthDriver}
          calculatedMetrics={selectedMonthMetrics}
          selectedMonth={selectedMonth}
        />

        {/* Main Data Table - Current Year Planning */}
        <PlanningDataTable
          monthDrivers={monthDrivers || []}
          onUpdateDriver={updateDriver}
          viewMode={viewMode}
          title={`Planejamento ${selectedYear}`}
          isEditable={true}
        />

        {/* Historical Section */}
        <HistoricalPlanningSection 
          historical={historical} 
          currentYear={selectedYear} 
        />
      </div>
    </AppLayout>
  );
}