import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Clock, Info } from "lucide-react";
import { CustomerRFV } from "@/hooks/useCustomerIntelligence";
import { cn } from "@/lib/utils";

interface PurchaseIntervalChartProps {
  customers: CustomerRFV[];
  isLoading?: boolean;
}

interface IntervalData {
  label: string;
  subLabel: string;
  avgDays: number | null;
  medianDays: number | null;
  count: number;
  distribution: { bucket: string; count: number; pct: number }[];
  color: string;
}

const calculateMedian = (values: number[]): number | null => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const getBuckets = (values: number[]): { bucket: string; count: number; pct: number }[] => {
  const buckets = [
    { bucket: "0-15d", min: 0, max: 15, count: 0 },
    { bucket: "16-30d", min: 16, max: 30, count: 0 },
    { bucket: "31-60d", min: 31, max: 60, count: 0 },
    { bucket: "61-90d", min: 61, max: 90, count: 0 },
    { bucket: ">90d", min: 91, max: Infinity, count: 0 },
  ];

  values.forEach(v => {
    const bucket = buckets.find(b => v >= b.min && v <= b.max);
    if (bucket) bucket.count++;
  });

  const total = values.length;
  return buckets.map(b => ({ bucket: b.bucket, count: b.count, pct: total > 0 ? (b.count / total) * 100 : 0 }));
};

export function PurchaseIntervalChart({ customers, isLoading }: PurchaseIntervalChartProps) {
  // Calculate intervals for each transition
  const intervals: IntervalData[] = React.useMemo(() => {
    const time2nd = customers.filter(c => c.time_to_2nd_order !== null).map(c => c.time_to_2nd_order!);
    const time3rd = customers.filter(c => c.time_to_3rd_order !== null).map(c => c.time_to_3rd_order!);
    const time4th = customers.filter(c => c.time_to_4th_order !== null).map(c => c.time_to_4th_order!);

    return [
      {
        label: "1ª → 2ª Compra",
        subLabel: "Janela crítica de ativação",
        avgDays: time2nd.length > 0 ? time2nd.reduce((a, b) => a + b, 0) / time2nd.length : null,
        medianDays: calculateMedian(time2nd),
        count: time2nd.length,
        distribution: getBuckets(time2nd),
        color: "hsl(var(--primary))",
      },
      {
        label: "2ª → 3ª Compra",
        subLabel: "Consolidação de hábito",
        avgDays: time3rd.length > 0 ? time3rd.reduce((a, b) => a + b, 0) / time3rd.length : null,
        medianDays: calculateMedian(time3rd),
        count: time3rd.length,
        distribution: getBuckets(time3rd),
        color: "hsl(142, 76%, 36%)",
      },
      {
        label: "3ª → 4ª Compra",
        subLabel: "Cliente fidelizado",
        avgDays: time4th.length > 0 ? time4th.reduce((a, b) => a + b, 0) / time4th.length : null,
        medianDays: calculateMedian(time4th),
        count: time4th.length,
        distribution: getBuckets(time4th),
        color: "hsl(262, 83%, 58%)",
      },
    ];
  }, [customers]);

  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <div className="h-5 bg-muted rounded w-48 animate-pulse" />
        </CardHeader>
        <CardContent>
          <div className="h-32 bg-muted rounded animate-pulse" />
        </CardContent>
      </Card>
    );
  }

  const hasData = intervals.some(i => i.count > 0);

  if (!hasData) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" />
            Tempo Entre Compras
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-foreground/60 text-center py-4">
            Dados insuficientes para análise de intervalos de recompra.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <TooltipProvider>
      <Card className="glass-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" />
            Tempo Entre Compras
            <Tooltip>
              <TooltipTrigger>
                <Info className="h-3.5 w-3.5 text-foreground/40" />
              </TooltipTrigger>
              <TooltipContent className="max-w-sm">
                <p>Distribuição do tempo (em dias) que os clientes levam entre uma compra e outra. Use para calibrar automações de email e campanhas de reativação.</p>
              </TooltipContent>
            </Tooltip>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {intervals.map((interval, idx) => (
            <div key={idx} className="space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm font-medium text-foreground">{interval.label}</span>
                  <span className="text-xs text-foreground/50 ml-2">{interval.subLabel}</span>
                </div>
                <div className="text-right">
                  {interval.avgDays !== null ? (
                    <div className="flex items-center gap-3">
                      <div>
                        <span className="text-xs text-foreground/50">Média</span>
                        <p className="text-lg font-bold tabular-nums" style={{ color: interval.color }}>
                          {Math.round(interval.avgDays)}d
                        </p>
                      </div>
                      <div>
                        <span className="text-xs text-foreground/50">Mediana</span>
                        <p className="text-sm font-medium tabular-nums text-foreground/80">
                          {interval.medianDays !== null ? `${Math.round(interval.medianDays)}d` : "—"}
                        </p>
                      </div>
                      <div>
                        <span className="text-xs text-foreground/50">n=</span>
                        <p className="text-sm font-medium tabular-nums text-foreground/60">
                          {interval.count.toLocaleString("pt-BR")}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <span className="text-sm text-foreground/40">Sem dados</span>
                  )}
                </div>
              </div>

              {/* Distribution bar */}
              {interval.count > 0 && (
                <div className="flex h-6 rounded-md overflow-hidden bg-muted/30">
                  {interval.distribution.map((bucket, bIdx) => (
                    <Tooltip key={bIdx}>
                      <TooltipTrigger asChild>
                        <div
                          className={cn(
                            "h-full flex items-center justify-center text-[10px] font-medium transition-all cursor-default",
                            bIdx === 0 && "rounded-l-md",
                            bIdx === interval.distribution.length - 1 && "rounded-r-md"
                          )}
                          style={{
                            width: `${Math.max(bucket.pct, bucket.pct > 0 ? 5 : 0)}%`,
                            backgroundColor: bucket.pct > 0 
                              ? `color-mix(in srgb, ${interval.color} ${30 + (bucket.pct / 100) * 70}%, transparent)` 
                              : "transparent",
                            color: bucket.pct > 15 ? "hsl(var(--foreground))" : "transparent",
                          }}
                        >
                          {bucket.pct > 15 ? `${bucket.pct.toFixed(0)}%` : ""}
                        </div>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p className="font-medium">{bucket.bucket}</p>
                        <p className="text-xs text-muted-foreground">
                          {bucket.count.toLocaleString("pt-BR")} clientes ({bucket.pct.toFixed(1)}%)
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  ))}
                </div>
              )}

              {/* Labels */}
              {interval.count > 0 && (
                <div className="flex justify-between text-[10px] text-foreground/40 px-1">
                  <span>0-15d</span>
                  <span>16-30d</span>
                  <span>31-60d</span>
                  <span>61-90d</span>
                  <span>&gt;90d</span>
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
