import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CohortSummary } from "@/hooks/useCustomerIntelligence";
import { Calendar } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface CustomerCohortSectionProps {
  cohorts: CohortSummary[];
  isLoading?: boolean;
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

const getHeatmapColor = (rate: number | null): string => {
  if (rate === null) return "bg-muted";
  if (rate >= 30) return "bg-emerald-500/80 text-white";
  if (rate >= 20) return "bg-emerald-500/50";
  if (rate >= 10) return "bg-amber-500/50";
  if (rate >= 5) return "bg-orange-500/50";
  return "bg-red-500/30";
};

export function CustomerCohortSection({ cohorts, isLoading }: CustomerCohortSectionProps) {
  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Análise de Cohorts</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse h-64 bg-muted rounded" />
        </CardContent>
      </Card>
    );
  }

  if (cohorts.length === 0) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            Análise de Cohorts
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-foreground/50 text-center py-8">
            Atualize a base para ver os cohorts por mês de primeira compra.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Take last 12 cohorts
  const displayCohorts = cohorts.slice(0, 12);

  // Calculate trend
  const recentCohorts = displayCohorts.slice(0, 3);
  const olderCohorts = displayCohorts.slice(3, 6);
  
  const avgRecent30d = recentCohorts.reduce((sum, c) => sum + (c.repurchase_30d_rate || 0), 0) / recentCohorts.length;
  const avgOlder30d = olderCohorts.length > 0 
    ? olderCohorts.reduce((sum, c) => sum + (c.repurchase_30d_rate || 0), 0) / olderCohorts.length 
    : avgRecent30d;
  
  const trendDirection = avgRecent30d > avgOlder30d ? "up" : avgRecent30d < avgOlder30d ? "down" : "stable";

  return (
    <Card className="glass-card">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium flex items-center gap-2">
          <Calendar className="h-4 w-4 text-primary" />
          Análise de Cohorts
          <span className="text-xs text-foreground/50 font-normal ml-2">
            Por mês da 1ª compra
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">Cohort</TableHead>
                <TableHead className="text-center w-20">Novos</TableHead>
                <TableHead className="text-center w-20">30d</TableHead>
                <TableHead className="text-center w-20">60d</TableHead>
                <TableHead className="text-center w-20">90d</TableHead>
                <TableHead className="text-right w-24">LTV Médio</TableHead>
                <TableHead className="text-right w-28">Receita</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayCohorts.map((cohort) => (
                <TableRow key={cohort.id}>
                  <TableCell className="font-medium">
                    {format(parseISO(cohort.cohort_month), "MMM/yy", { locale: ptBR })}
                  </TableCell>
                  <TableCell className="text-center">
                    {cohort.acquired_customers}
                  </TableCell>
                  <TableCell className="text-center p-1">
                    <div className={cn(
                      "py-1 px-2 rounded text-sm font-medium",
                      getHeatmapColor(cohort.repurchase_30d_rate)
                    )}>
                      {cohort.repurchase_30d_rate?.toFixed(1) ?? "—"}%
                    </div>
                  </TableCell>
                  <TableCell className="text-center p-1">
                    <div className={cn(
                      "py-1 px-2 rounded text-sm font-medium",
                      getHeatmapColor(cohort.repurchase_60d_rate)
                    )}>
                      {cohort.repurchase_60d_rate?.toFixed(1) ?? "—"}%
                    </div>
                  </TableCell>
                  <TableCell className="text-center p-1">
                    <div className={cn(
                      "py-1 px-2 rounded text-sm font-medium",
                      getHeatmapColor(cohort.repurchase_90d_rate)
                    )}>
                      {cohort.repurchase_90d_rate?.toFixed(1) ?? "—"}%
                    </div>
                  </TableCell>
                  <TableCell className="text-right text-sm">
                    {formatCurrency(cohort.cohort_aov)}
                  </TableCell>
                  <TableCell className="text-right text-sm font-medium">
                    {formatCurrency(cohort.cohort_revenue)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Trend indicator */}
        <div className={cn(
          "p-3 rounded-lg border",
          trendDirection === "up" ? "bg-emerald-500/10 border-emerald-500/30" :
          trendDirection === "down" ? "bg-red-500/10 border-red-500/30" :
          "bg-muted border-border"
        )}>
          <p className="text-sm text-foreground/80">
            <span className="font-medium">
              {trendDirection === "up" ? "📈 Tendência positiva:" : 
               trendDirection === "down" ? "📉 Tendência negativa:" : 
               "➡️ Tendência estável:"}
            </span>{" "}
            Os cohorts recentes têm taxa de recompra em 30d de{" "}
            <strong>{avgRecent30d.toFixed(1)}%</strong>
            {olderCohorts.length > 0 && (
              <> vs <strong>{avgOlder30d.toFixed(1)}%</strong> dos anteriores</>
            )}.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
