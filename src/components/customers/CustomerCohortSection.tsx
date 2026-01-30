import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CohortSummary } from "@/hooks/useCustomerIntelligence";
import { Calendar, Info } from "lucide-react";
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
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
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
    <TooltipProvider>
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            <CardTitle className="text-base font-medium">Análise de Cohorts</CardTitle>
            <span className="text-xs text-foreground/50 font-normal">
              Por mês da 1ª compra
            </span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-4 w-4 text-foreground/40 cursor-help ml-auto" />
              </TooltipTrigger>
              <TooltipContent side="left" className="max-w-sm text-sm">
                <p className="font-medium mb-1">Como analisar cohorts:</p>
                <p className="mb-2">Cada linha é um grupo de clientes que fizeram sua 1ª compra no mesmo mês. As colunas mostram % de recompra em 30/60/90 dias.</p>
                <p className="text-foreground/70"><strong>Verde escuro:</strong> ≥30% (excelente)</p>
                <p className="text-foreground/70"><strong>Verde claro:</strong> 20-30% (bom)</p>
                <p className="text-foreground/70"><strong>Amarelo:</strong> 10-20% (médio)</p>
                <p className="text-foreground/70"><strong>Vermelho:</strong> &lt;10% (ruim)</p>
              </TooltipContent>
            </Tooltip>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-24">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="cursor-help">Cohort</span>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="text-sm">
                        Mês em que o cliente fez sua primeira compra
                      </TooltipContent>
                    </Tooltip>
                  </TableHead>
                  <TableHead className="text-center w-20">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="cursor-help">Novos</span>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="text-sm">
                        Número de novos clientes adquiridos no mês
                      </TooltipContent>
                    </Tooltip>
                  </TableHead>
                  <TableHead className="text-center w-20">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="cursor-help">30d</span>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="text-sm">
                        % de clientes que fizeram 2ª compra em até 30 dias
                      </TooltipContent>
                    </Tooltip>
                  </TableHead>
                  <TableHead className="text-center w-20">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="cursor-help">60d</span>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="text-sm">
                        % de clientes que fizeram 2ª compra em até 60 dias
                      </TooltipContent>
                    </Tooltip>
                  </TableHead>
                  <TableHead className="text-center w-20">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="cursor-help">90d</span>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="text-sm">
                        % de clientes que fizeram 2ª compra em até 90 dias
                      </TooltipContent>
                    </Tooltip>
                  </TableHead>
                  <TableHead className="text-right w-24">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="cursor-help">LTV Médio</span>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="text-sm">
                        Valor médio gasto por cliente do cohort até hoje
                      </TooltipContent>
                    </Tooltip>
                  </TableHead>
                  <TableHead className="text-right w-28">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="cursor-help">Receita</span>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="text-sm">
                        Receita total acumulada do cohort
                      </TooltipContent>
                    </Tooltip>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayCohorts.map((cohort) => (
                  <TableRow key={cohort.id}>
                    <TableCell className="font-medium">
                      {format(parseISO(cohort.cohort_month), "MMM/yy", { locale: ptBR })}
                    </TableCell>
                    <TableCell className="text-center tabular-nums">
                      {cohort.acquired_customers.toLocaleString("pt-BR")}
                    </TableCell>
                    <TableCell className="text-center p-1">
                      <div className={cn(
                        "py-1 px-2 rounded text-sm font-medium tabular-nums",
                        getHeatmapColor(cohort.repurchase_30d_rate)
                      )}>
                        {cohort.repurchase_30d_rate?.toFixed(1) ?? "—"}%
                      </div>
                    </TableCell>
                    <TableCell className="text-center p-1">
                      <div className={cn(
                        "py-1 px-2 rounded text-sm font-medium tabular-nums",
                        getHeatmapColor(cohort.repurchase_60d_rate)
                      )}>
                        {cohort.repurchase_60d_rate?.toFixed(1) ?? "—"}%
                      </div>
                    </TableCell>
                    <TableCell className="text-center p-1">
                      <div className={cn(
                        "py-1 px-2 rounded text-sm font-medium tabular-nums",
                        getHeatmapColor(cohort.repurchase_90d_rate)
                      )}>
                        {cohort.repurchase_90d_rate?.toFixed(1) ?? "—"}%
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-sm tabular-nums">
                      {formatCurrency(cohort.cohort_aov)}
                    </TableCell>
                    <TableCell className="text-right text-sm font-medium tabular-nums">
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
              <strong className="tabular-nums">{avgRecent30d.toFixed(1)}%</strong>
              {olderCohorts.length > 0 && (
                <> vs <strong className="tabular-nums">{avgOlder30d.toFixed(1)}%</strong> dos anteriores</>
              )}.
            </p>
          </div>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
