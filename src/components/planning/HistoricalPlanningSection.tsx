import React from "react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { History, TrendingUp, TrendingDown } from "lucide-react";
import { MonthTarget, MonthlyExecuted } from "@/hooks/usePlanningData";
import { formatCurrency } from "@/lib/constants";

interface HistoricalPlanningSectionProps {
  historical: Record<number, { targets: MonthTarget[]; executed: MonthlyExecuted[] }>;
  currentYear: number;
}

const MONTH_NAMES = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez"
];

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
      <CardContent>
        <Accordion type="single" collapsible className="w-full">
          {years.map((year) => {
            const data = historical[year];
            const totalPlanned = data.targets.reduce((sum, t) => sum + (t.target_revenue || 0), 0);
            const totalExecuted = data.executed.reduce((sum, e) => sum + (Number(e.revenue) || 0), 0);
            const variance = totalPlanned > 0 ? ((totalExecuted - totalPlanned) / totalPlanned) * 100 : 0;

            return (
              <AccordionItem key={year} value={String(year)}>
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex items-center justify-between w-full pr-4">
                    <span className="font-semibold">{year} - Planejamento histórico para análise</span>
                    <div className="flex items-center gap-4 text-sm">
                      <span className="text-muted-foreground">
                        Plan: {formatCurrency(totalPlanned)}
                      </span>
                      <span className="text-muted-foreground">
                        Exec: {formatCurrency(totalExecuted)}
                      </span>
                      <span className={variance >= 0 ? "text-success" : "text-destructive"}>
                        {variance >= 0 ? <TrendingUp className="inline h-4 w-4 mr-1" /> : <TrendingDown className="inline h-4 w-4 mr-1" />}
                        {variance >= 0 ? "+" : ""}{variance.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-32">Mês</TableHead>
                          <TableHead className="text-right">Planejado</TableHead>
                          <TableHead className="text-right">Executado</TableHead>
                          <TableHead className="text-right">Variação</TableHead>
                          <TableHead className="text-right">ROAS Plan</TableHead>
                          <TableHead className="text-right">ROAS Real</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {MONTH_NAMES.map((name, index) => {
                          const month = index + 1;
                          const target = data.targets.find((t) => t.month === month);
                          const executed = data.executed.find((e) => e.month === month);
                          
                          const plannedRev = target?.target_revenue || 0;
                          const plannedSpend = target?.target_spend || 0;
                          const executedRev = Number(executed?.revenue) || 0;
                          const executedSpend = Number(executed?.spend) || 0;
                          
                          const monthVariance = plannedRev > 0 
                            ? ((executedRev - plannedRev) / plannedRev) * 100 
                            : 0;
                          
                          const plannedRoas = plannedSpend > 0 ? plannedRev / plannedSpend : 0;
                          const executedRoas = executedSpend > 0 ? executedRev / executedSpend : 0;

                          return (
                            <TableRow key={month}>
                              <TableCell className="font-medium">{name}</TableCell>
                              <TableCell className="text-right font-mono">
                                {formatCurrency(plannedRev)}
                              </TableCell>
                              <TableCell className="text-right font-mono">
                                {formatCurrency(executedRev)}
                              </TableCell>
                              <TableCell className={`text-right font-mono ${monthVariance >= 0 ? "text-success" : "text-destructive"}`}>
                                {monthVariance !== 0 ? `${monthVariance >= 0 ? "+" : ""}${monthVariance.toFixed(1)}%` : "-"}
                              </TableCell>
                              <TableCell className="text-right font-mono">
                                {plannedRoas > 0 ? `${plannedRoas.toFixed(2)}x` : "-"}
                              </TableCell>
                              <TableCell className="text-right font-mono">
                                {executedRoas > 0 ? `${executedRoas.toFixed(2)}x` : "-"}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                        <TableRow className="bg-muted/30 font-bold">
                          <TableCell>TOTAL</TableCell>
                          <TableCell className="text-right font-mono">
                            {formatCurrency(totalPlanned)}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {formatCurrency(totalExecuted)}
                          </TableCell>
                          <TableCell className={`text-right font-mono ${variance >= 0 ? "text-success" : "text-destructive"}`}>
                            {variance >= 0 ? "+" : ""}{variance.toFixed(1)}%
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {data.targets.reduce((s, t) => s + (t.target_spend || 0), 0) > 0
                              ? `${(totalPlanned / data.targets.reduce((s, t) => s + (t.target_spend || 0), 0)).toFixed(2)}x`
                              : "-"}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {data.executed.reduce((s, e) => s + (Number(e.spend) || 0), 0) > 0
                              ? `${(totalExecuted / data.executed.reduce((s, e) => s + (Number(e.spend) || 0), 0)).toFixed(2)}x`
                              : "-"}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </CardContent>
    </Card>
  );
}
