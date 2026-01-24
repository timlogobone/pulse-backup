import React, { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePlanningData } from "@/hooks/usePlanningData";
import { useMonthDrivers, MonthDriver } from "@/hooks/useMonthDrivers";
import { PlanningInsightsCard } from "@/components/planning/PlanningInsightsCard";
import { PlanningFilters } from "@/components/planning/PlanningFilters";
import { MetricDriversRow } from "@/components/planning/MetricDriversRow";
import { RevenueProjectionChart } from "@/components/planning/RevenueProjectionChart";
import { PlanningDataTable } from "@/components/planning/PlanningDataTable";
import { HistoricalPlanningSection } from "@/components/planning/HistoricalPlanningSection";
import { DriversEditDialog } from "@/components/planning/DriversEditDialog";
import { Loader2 } from "lucide-react";

export default function PlanningPage() {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [viewMode, setViewMode] = useState<"planned" | "executed" | "compare">("planned");
  const [groupBy, setGroupBy] = useState<"quarter" | "month">("quarter");
  const [driversDialogOpen, setDriversDialogOpen] = useState(false);

  const years = [currentYear - 1, currentYear, currentYear + 1];

  const {
    drivers,
    targets,
    planningRows,
    totals,
    historical,
    isLoading: isPlanningLoading,
    saveDrivers,
    isSaving,
  } = usePlanningData(selectedYear);

  const {
    data: monthDrivers,
    updateDriver,
    isLoading: isDriversLoading,
  } = useMonthDrivers(selectedYear);

  const isLoading = isPlanningLoading || isDriversLoading;
  const avgSessions = totals.planned.sessions / 12;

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

        {/* Filters */}
        <PlanningFilters
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          groupBy={groupBy}
          onGroupByChange={setGroupBy}
          onEditDrivers={() => setDriversDialogOpen(true)}
        />

        {/* Revenue Chart */}
        <RevenueProjectionChart data={planningRows} viewMode={viewMode} />

        {/* Metric Drivers Row */}
        <MetricDriversRow
          drivers={drivers}
          totalRevenue={totals.planned.revenue}
          totalSpend={totals.planned.spend}
          avgSessions={avgSessions}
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

      {/* Drivers Edit Dialog */}
      <DriversEditDialog
        open={driversDialogOpen}
        onOpenChange={setDriversDialogOpen}
        drivers={drivers}
        onSave={saveDrivers}
        isSaving={isSaving}
      />
    </AppLayout>
  );
}
