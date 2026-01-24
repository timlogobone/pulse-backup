import React, { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { DriversCard } from "@/components/planning/DriversCard";
import { MonthlyTargetsTable } from "@/components/planning/MonthlyTargetsTable";
import { SensitivityAnalysis } from "@/components/planning/SensitivityAnalysis";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function PlanningPage() {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);

  const years = [currentYear - 1, currentYear, currentYear + 1];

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
        <DriversCard year={selectedYear} />
        <MonthlyTargetsTable year={selectedYear} />
        <SensitivityAnalysis year={selectedYear} />
      </div>
    </AppLayout>
  );
}
