import React, { forwardRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { CreativeRadarSummary } from "@/hooks/useCreativeRadar";

interface SummaryCardProps {
  label: string;
  value: string;
  delta: number;
  prefix?: string;
}

const SummaryCard = forwardRef<HTMLDivElement, SummaryCardProps>(
  ({ label, value, delta, prefix }, ref) => {
    const isPositive = delta >= 0;

    return (
      <Card ref={ref} className="bg-card border-border/50">
        <CardContent className="p-4">
          <p className="text-xs text-muted-foreground mb-1">{label}</p>
          <p className="text-xl font-semibold tabular-nums">
            {prefix}
            {value}
          </p>
          <div
            className={cn(
              "flex items-center gap-1 text-xs mt-1",
              isPositive ? "text-green-400" : "text-red-400"
            )}
          >
            {isPositive ? (
              <TrendingUp className="h-3 w-3" />
            ) : (
              <TrendingDown className="h-3 w-3" />
            )}
            <span className="tabular-nums">
              {isPositive ? "+" : ""}
              {delta.toFixed(1)}%
            </span>
            <span className="text-muted-foreground">vs anterior</span>
          </div>
        </CardContent>
      </Card>
    );
  }
);

SummaryCard.displayName = "SummaryCard";

interface CreativeRadarSummaryCardsProps {
  summary: CreativeRadarSummary;
}

export function CreativeRadarSummaryCards({ summary }: CreativeRadarSummaryCardsProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
      <SummaryCard
        label="CTR Link"
        value={`${summary.ctrLink.toFixed(2)}%`}
        delta={summary.ctrLinkDelta}
      />
      <SummaryCard
        label="TSR Médio"
        value={`${summary.tsrAvg.toFixed(1)}%`}
        delta={summary.tsrDelta}
      />
      <SummaryCard
        label="ROAS Médio"
        value={`${summary.roasAvg.toFixed(2)}x`}
        delta={summary.roasDelta}
      />
      <SummaryCard
        label="Vendas"
        value={summary.revenue.toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
          minimumFractionDigits: 0,
          maximumFractionDigits: 0,
        })}
        delta={summary.revenueDelta}
      />
      <SummaryCard
        label="Compras"
        value={summary.purchases.toLocaleString("pt-BR")}
        delta={summary.purchasesDelta}
      />
    </div>
  );
}
