import React from "react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { History, TrendingUp, TrendingDown } from "lucide-react";
import { MonthTarget, MonthlyExecuted } from "@/hooks/usePlanningData";
import { useMonthDrivers, MonthDriver, calculateMetricsFromDrivers } from "@/hooks/useMonthDrivers";
import { PlanningDataTable } from "./PlanningDataTable";
import { formatCurrency } from "@/lib/constants";

interface HistoricalPlanningSectionProps {
  historical: Record<number, { targets: MonthTarget[]; executed: MonthlyExecuted[] }>;
  currentYear: number;
}

export function HistoricalPlanningSection({ historical, currentYear }: HistoricalPlanningSectionProps) {
  const years = Object.keys(historical)
    .map(Number)
    .filter((y) => y < currentYear)
    .sort((a, b) => b - a);

  if (years.length === 0) {
    return null;
  }

  return (
    <Card className="glass-card">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <History className="h-5 w-5 text-muted-foreground" />
          Histórico de Planejamentos
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Planejamento bom aprende com passado, mas decide o presente.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <Accordion type="single" collapsible className="w-full">
          {years.map((year) => (
            <HistoricalYearAccordion key={year} year={year} data={historical[year]} />
          ))}
        </Accordion>
      </CardContent>
    </Card>
  );
}

interface HistoricalYearAccordionProps {
  year: number;
  data: { targets: MonthTarget[]; executed: MonthlyExecuted[] };
}

function HistoricalYearAccordion({ year, data }: HistoricalYearAccordionProps) {
  const { data: monthDrivers, updateDriver, isLoading } = useMonthDrivers(year);

  // Calculate totals from executed data
  const totalPlanned = data.targets.reduce((sum, t) => sum + (t.target_revenue || 0), 0);
  const totalExecuted = data.executed.reduce((sum, e) => sum + (Number(e.revenue) || 0), 0);
  const variance = totalPlanned > 0 ? ((totalExecuted - totalPlanned) / totalPlanned) * 100 : 0;

  // Calculate totals from drivers if available
  let totalDriverRevenue = 0;
  if (monthDrivers && monthDrivers.length > 0) {
    for (let m = 1; m <= 12; m++) {
      const driver = monthDrivers.find((d) => d.month === m);
      if (driver) {
        const metrics = calculateMetricsFromDrivers(driver);
        totalDriverRevenue += metrics.revenue_captured;
      }
    }
  }

  return (
    <AccordionItem value={String(year)}>
      <AccordionTrigger className="hover:no-underline">
        <div className="flex items-center justify-between w-full pr-4">
          <span className="font-semibold">{year} - Planejamento histórico para análise</span>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-muted-foreground">
              Plan: {formatCurrency(totalDriverRevenue > 0 ? totalDriverRevenue : totalPlanned)}
            </span>
            <span className="text-muted-foreground">
              Exec: {formatCurrency(totalExecuted)}
            </span>
            {totalExecuted > 0 && (
              <span className={variance >= 0 ? "text-success" : "text-destructive"}>
                {variance >= 0 ? (
                  <TrendingUp className="inline h-4 w-4 mr-1" />
                ) : (
                  <TrendingDown className="inline h-4 w-4 mr-1" />
                )}
                {variance >= 0 ? "+" : ""}
                {variance.toFixed(1)}%
              </span>
            )}
          </div>
        </div>
      </AccordionTrigger>
      <AccordionContent>
        {isLoading ? (
          <div className="p-8 text-center text-muted-foreground">Carregando...</div>
        ) : (
          <PlanningDataTable
            monthDrivers={monthDrivers || []}
            onUpdateDriver={updateDriver}
            viewMode="planned"
            title={`Drivers ${year}`}
            isEditable={true}
          />
        )}
      </AccordionContent>
    </AccordionItem>
  );
}
