import React, { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { DailyTable } from "@/components/daily/DailyTable";
import { DailyStats } from "@/components/daily/DailyStats";
import { useDailyData } from "@/hooks/useDailyData";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MONTHS_PT } from "@/lib/constants";

export default function DailyPage() {
  const today = new Date();
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth() + 1);

  const { allDays, mtdTotals, saveDay, isSaving, isLoading } = useDailyData(selectedYear, selectedMonth);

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

  return (
    <AppLayout>
      <PageHeader title="Controle Diário" description="Registre os dados de performance diária">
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

      <div className="space-y-6">
        <DailyStats mtdTotals={{
          revenue: mtdTotals.revenue,
          spend: mtdTotals.spend,
          orders_approved: mtdTotals.orders_approved,
          roas: mtdTotals.roas ?? null,
        }} />
        <DailyTable days={allDays} onSave={saveDay} isSaving={isSaving} isLoading={isLoading} />
      </div>
    </AppLayout>
  );
}
