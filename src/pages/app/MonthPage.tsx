import React, { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { SummaryCards } from "@/components/month/SummaryCards";
import { TargetProjection } from "@/components/month/TargetProjection";
import { WeeklyRhythm } from "@/components/month/WeeklyRhythm";
import { InvestmentPacing } from "@/components/month/InvestmentPacing";
import { RevenuePacing } from "@/components/month/RevenuePacing";
import { InsightCard } from "@/components/month/InsightCard";
import { SuggestedActions } from "@/components/month/SuggestedActions";
import { RevenueSpendChart } from "@/components/charts/RevenueSpendChart";
import { WeeklyComparisonChart } from "@/components/charts/WeeklyComparisonChart";
import { useMonthPacing } from "@/hooks/useMonthPacing";
import { useMonthlyChart, useWeeklyComparisonChart } from "@/hooks/useChartData";
import { useTasks } from "@/hooks/useTasks";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { MONTHS_PT } from "@/lib/constants";

export default function MonthPage() {
  const today = new Date();
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth() + 1);

  const { data, isLoading } = useMonthPacing(selectedYear, selectedMonth);
  const { data: chartData, isLoading: chartLoading } = useMonthlyChart(selectedYear, selectedMonth);
  const { data: weeklyChartData, isLoading: weeklyLoading } = useWeeklyComparisonChart(selectedYear, selectedMonth);
  const { createTask } = useTasks();

  const handleCreateTask = (title: string, description: string, iceScore: number) => {
    createTask({ title, description, iceScore });
  };

  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear(selectedYear - 1);
    } else {
      setSelectedMonth(selectedMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear(selectedYear + 1);
    } else {
      setSelectedMonth(selectedMonth + 1);
    }
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <PageHeader title="Pacing Mensal" description={`${MONTHS_PT[selectedMonth - 1]} ${selectedYear}`}>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={handlePrevMonth}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Select value={selectedMonth.toString()} onValueChange={(v) => setSelectedMonth(parseInt(v))}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTHS_PT.map((month, index) => (
                <SelectItem key={index} value={(index + 1).toString()}>{month}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={selectedYear.toString()} onValueChange={(v) => setSelectedYear(parseInt(v))}>
            <SelectTrigger className="w-24">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[selectedYear - 1, selectedYear, selectedYear + 1].map((year) => (
                <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" onClick={handleNextMonth}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </PageHeader>

      {data && (
        <div className="space-y-6">
          <SummaryCards mtd={data.mtd} />
          <RevenueSpendChart data={chartData || []} isLoading={chartLoading} />
          
          <div className="grid gap-6 lg:grid-cols-2">
            <TargetProjection target={data.target} mtd={data.mtd} projection={data.projection} />
            <WeeklyComparisonChart data={weeklyChartData || []} isLoading={weeklyLoading} />
          </div>

          <WeeklyRhythm weeks={data.weeks} />

          <div className="grid gap-6 lg:grid-cols-2">
            <InvestmentPacing weeks={data.weeks} targetSpend={data.target.spend} />
            <RevenuePacing weeks={data.weeks} targetRevenue={data.target.revenue} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <InsightCard data={data} />
            <SuggestedActions data={data} onCreateTask={handleCreateTask} />
          </div>
        </div>
      )}
    </AppLayout>
  );
}
