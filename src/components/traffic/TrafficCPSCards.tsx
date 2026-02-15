import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus, HelpCircle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { TrafficMetrics } from "@/hooks/useTrafficAnalysis";

interface Props {
  metrics: TrafficMetrics | null;
  spend: number;
  compSpend: number;
  spendMeta: number;
  compSpendMeta: number;
  spendGoogle: number;
  compSpendGoogle: number;
  spendTiktok: number;
  compSpendTiktok: number;
  isLoading: boolean;
  comparisonLabel?: string;
}

interface CPSItem {
  label: string;
  cps: number;
  compCps: number;
  tooltip: string;
}

const fmtCurrency = (v: number) =>
  v === 0 ? "—" : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 }).format(v);

export function TrafficCPSCards({
  metrics, spend, compSpend, spendMeta, compSpendMeta,
  spendGoogle, compSpendGoogle, spendTiktok, compSpendTiktok,
  isLoading, comparisonLabel = "VS MTD",
}: Props) {
  if (isLoading || !metrics) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
      </div>
    );
  }

  const safeCps = (s: number, sess: number) => (sess > 0 ? s / sess : 0);

  const items: CPSItem[] = [
    {
      label: "CPS Geral",
      cps: safeCps(spend, metrics.sessions.value),
      compCps: safeCps(compSpend, metrics.sessions.previousValue),
      tooltip: "Custo por sessão geral: Investimento total em mídia dividido pelo total de sessões.",
    },
    {
      label: "CPS Meta",
      cps: safeCps(spendMeta, metrics.sessionsFacebook.value),
      compCps: safeCps(compSpendMeta, metrics.sessionsFacebook.previousValue),
      tooltip: "Custo por sessão Meta Ads (Facebook/Instagram): Investimento Meta dividido por sessões Meta.",
    },
    {
      label: "CPS Google",
      cps: safeCps(spendGoogle, metrics.sessionsGoogle.value),
      compCps: safeCps(compSpendGoogle, metrics.sessionsGoogle.previousValue),
      tooltip: "Custo por sessão Google Ads: Investimento Google dividido por sessões Google.",
    },
    {
      label: "CPS TikTok",
      cps: safeCps(spendTiktok, metrics.sessionsTiktok.value),
      compCps: safeCps(compSpendTiktok, metrics.sessionsTiktok.previousValue),
      tooltip: "Custo por sessão TikTok Ads: Investimento TikTok dividido por sessões TikTok.",
    },
  ];

  return (
    <TooltipProvider>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {items.map((item) => {
          const delta = item.compCps > 0 ? ((item.cps - item.compCps) / item.compCps) * 100 : 0;
          // For CPS, lower is better so invert deltaType
          const deltaType = delta < 0 ? "positive" : delta > 0 ? "negative" : "neutral";
          const DeltaIcon = deltaType === "positive" ? TrendingDown : deltaType === "negative" ? TrendingUp : Minus;

          return (
            <Card key={item.label} className="bg-card/50 border-border/50 hover:bg-card/80 transition-colors">
              <CardContent className="p-3">
                <div className="flex items-center justify-between gap-1 mb-1">
                  <p className="text-xs text-muted-foreground truncate">{item.label}</p>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <HelpCircle className="h-3 w-3 text-muted-foreground/50 hover:text-muted-foreground cursor-help shrink-0" />
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-xs">
                      <p className="text-sm">{item.tooltip}</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <p className="text-lg font-semibold tabular-nums truncate">{fmtCurrency(item.cps)}</p>
                {item.cps > 0 && delta !== 0 && (
                  <div className="flex items-center gap-1 mt-1 flex-wrap">
                    <div className={cn(
                      "flex items-center gap-0.5 text-xs font-medium shrink-0",
                      deltaType === "positive" && "text-success",
                      deltaType === "negative" && "text-destructive",
                      deltaType === "neutral" && "text-muted-foreground",
                    )}>
                      <DeltaIcon className="h-3 w-3" />
                      <span>{delta > 0 ? "+" : ""}{delta.toFixed(1)}%</span>
                    </div>
                    {item.compCps > 0 && (
                      <span className="text-[10px] text-muted-foreground truncate">
                        {comparisonLabel} ({fmtCurrency(item.compCps)})
                      </span>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </TooltipProvider>
  );
}
