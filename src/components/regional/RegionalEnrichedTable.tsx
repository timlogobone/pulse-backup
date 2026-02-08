import React, { useState, useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowUpDown, ChevronRight, Eye, EyeOff, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { RegionalPerformanceData, REGION_NAMES, BrazilianRegion } from "@/hooks/useRegionalAdsPerformance";
import { QuadrantType, QUADRANT_CONFIG, REGIONAL_BENCHMARKS } from "@/lib/regionalConstants";
import { CostSettings } from "./RegionalCostsAccordion";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface RegionalEnrichedTableProps {
  data: RegionalPerformanceData[];
  searchQuery: string;
  onStateClick: (state: RegionalPerformanceData) => void;
  showDetails: boolean;
  onToggleDetails: () => void;
  totalRevenue: number;
  totalSpend: number;
  costSettings: CostSettings;
  activeChip: QuadrantType | null;
}

type SortField = "state" | "revenue" | "orders" | "estimatedSpend" | "roas" | "marginPct" | "cac" | "cpa" | "newCustomers" | "avgTicket" | "sessions" | "spendMeta" | "spendGoogle" | "spendShare" | "revenueShare" | "efficiencyIndex" | "realMarginPct" | "conversionRate";
type SortDirection = "asc" | "desc";

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function getMarginBadgeVariant(margin: number): "default" | "secondary" | "destructive" {
  if (margin <= REGIONAL_BENCHMARKS.GOOD_ADS_MARGIN_PCT) return "default";
  if (margin <= REGIONAL_BENCHMARKS.BAD_ADS_MARGIN_PCT) return "secondary";
  return "destructive";
}

function getMarginColor(margin: number): string {
  if (margin <= REGIONAL_BENCHMARKS.GOOD_ADS_MARGIN_PCT) return "text-emerald-400";
  if (margin <= REGIONAL_BENCHMARKS.BAD_ADS_MARGIN_PCT) return "text-yellow-400";
  return "text-red-400";
}

function getEfficiencyColor(index: number): string {
  if (index >= REGIONAL_BENCHMARKS.MIN_EFFICIENCY_INDEX_SCALE) return "text-emerald-400";
  if (index >= REGIONAL_BENCHMARKS.MAX_EFFICIENCY_INDEX_CUT) return "text-foreground";
  return "text-red-400";
}

function getQuadrant(
  revenue: number,
  marginPct: number,
  medianRevenue: number,
  prevRevenue?: number,
  prevSpend?: number,
  currentSpend?: number
): QuadrantType {
  // Check for anomaly first
  if (prevRevenue !== undefined && prevSpend !== undefined && currentSpend !== undefined) {
    const revenueChange = prevRevenue > 0 ? ((revenue - prevRevenue) / prevRevenue) * 100 : 0;
    const spendChange = prevSpend > 0 ? ((currentSpend - prevSpend) / prevSpend) * 100 : 0;
    
    if (spendChange >= REGIONAL_BENCHMARKS.ANOMALY_SPEND_INCREASE_PCT && 
        revenueChange <= REGIONAL_BENCHMARKS.ANOMALY_REVENUE_DECREASE_PCT) {
      return "anomalia";
    }
  }

  const isHighRevenue = revenue >= medianRevenue;
  const isGoodMargin = marginPct <= REGIONAL_BENCHMARKS.GOOD_ADS_MARGIN_PCT;
  const isBadMargin = marginPct >= REGIONAL_BENCHMARKS.BAD_ADS_MARGIN_PCT;

  if (isHighRevenue && isGoodMargin) return "escalar";
  if (isHighRevenue && isBadMargin) return "otimizar";
  if (!isHighRevenue && isGoodMargin) return "testar";
  if (!isHighRevenue && isBadMargin) return "cortar";
  
  if (isHighRevenue) return "otimizar";
  return "testar";
}

export function RegionalEnrichedTable({
  data,
  searchQuery,
  onStateClick,
  showDetails,
  onToggleDetails,
  totalRevenue,
  totalSpend,
  costSettings,
  activeChip,
}: RegionalEnrichedTableProps) {
  const [sortField, setSortField] = useState<SortField>("revenue");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  // Calculate median revenue for quadrant classification
  const medianRevenue = useMemo(() => {
    if (data.length === 0) return 0;
    const sortedRevenues = [...data].sort((a, b) => a.revenue - b.revenue);
    const mid = Math.floor(sortedRevenues.length / 2);
    return sortedRevenues.length % 2 !== 0
      ? sortedRevenues[mid].revenue
      : (sortedRevenues[mid - 1].revenue + sortedRevenues[mid].revenue) / 2;
  }, [data]);

  // Enrich data with computed fields
  const enrichedData = useMemo(() => {
    return data.map((item) => {
      const spendShare = totalSpend > 0 ? (item.estimatedSpend / totalSpend) * 100 : 0;
      const revenueShare = totalRevenue > 0 ? (item.revenue / totalRevenue) * 100 : 0;
      const efficiencyIndex = spendShare > 0 ? revenueShare / spendShare : 0;
      
      // Real margin calculation
      let realMarginPct = 0;
      if (item.revenue > 0) {
        let costs = item.estimatedSpend;
        if (costSettings.enableFreight) {
          // Assuming avg freight is stored somewhere - for now use 0
          // TODO: integrate actual freight data
        }
        if (costSettings.enableCardFees) {
          costs += item.revenue * (costSettings.cardFeePercent / 100);
        }
        realMarginPct = ((item.revenue - costs) / item.revenue) * 100;
      }

      const quadrant = getQuadrant(item.revenue, item.marginPct, medianRevenue);

      return {
        ...item,
        spendShare,
        revenueShare,
        efficiencyIndex,
        realMarginPct,
        quadrant,
      };
    });
  }, [data, totalRevenue, totalSpend, medianRevenue, costSettings]);

  const filteredAndSortedData = useMemo(() => {
    let result = [...enrichedData];

    // Filter by search
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (item) =>
          item.state.toLowerCase().includes(query) ||
          item.stateName.toLowerCase().includes(query) ||
          REGION_NAMES[item.region].toLowerCase().includes(query)
      );
    }

    // Filter by active chip
    if (activeChip) {
      result = result.filter((item) => item.quadrant === activeChip);
    }

    // Sort
    result.sort((a, b) => {
      let aVal: number | string = (a as any)[sortField];
      let bVal: number | string = (b as any)[sortField];

      if (sortField === "state") {
        return sortDirection === "asc"
          ? (aVal as string).localeCompare(bVal as string)
          : (bVal as string).localeCompare(aVal as string);
      }

      return sortDirection === "asc"
        ? (aVal as number) - (bVal as number)
        : (bVal as number) - (aVal as number);
    });

    return result;
  }, [enrichedData, searchQuery, sortField, sortDirection, activeChip]);

  // Calculate totals
  const totals = useMemo(() => {
    const t = {
      revenue: filteredAndSortedData.reduce((acc, s) => acc + s.revenue, 0),
      orders: filteredAndSortedData.reduce((acc, s) => acc + s.orders, 0),
      spend: filteredAndSortedData.reduce((acc, s) => acc + s.estimatedSpend, 0),
      spendMeta: filteredAndSortedData.reduce((acc, s) => acc + s.spendMeta, 0),
      spendGoogle: filteredAndSortedData.reduce((acc, s) => acc + s.spendGoogle, 0),
      newCustomers: filteredAndSortedData.reduce((acc, s) => acc + s.newCustomers, 0),
      sessions: filteredAndSortedData.reduce((acc, s) => acc + s.sessions, 0),
    };

    return {
      ...t,
      roas: t.spend > 0 ? t.revenue / t.spend : 0,
      marginPct: t.revenue > 0 ? (t.spend / t.revenue) * 100 : 0,
      cac: t.newCustomers > 0 ? t.spend / t.newCustomers : 0,
      cpa: t.orders > 0 ? t.spend / t.orders : 0,
      avgTicket: t.orders > 0 ? t.revenue / t.orders : 0,
      conversionRate: t.sessions > 0 ? (t.orders / t.sessions) * 100 : 0,
      spendShare: 100,
      revenueShare: 100,
      efficiencyIndex: 1,
    };
  }, [filteredAndSortedData]);

  const SortButton = ({ field, children, tooltip }: { field: SortField; children: React.ReactNode; tooltip?: string }) => {
    const button = (
      <Button
        variant="ghost"
        size="sm"
        className="-ml-3 h-8 data-[state=open]:bg-accent"
        onClick={() => handleSort(field)}
      >
        {children}
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    );

    if (tooltip) {
      return (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>{button}</TooltipTrigger>
            <TooltipContent>
              <p className="text-sm">{tooltip}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    }

    return button;
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Mostrando {filteredAndSortedData.length} resultado{filteredAndSortedData.length !== 1 ? "s" : ""}
          {activeChip && (
            <span className="ml-2">
              • Filtro: <Badge variant="outline" className="ml-1">{QUADRANT_CONFIG[activeChip].label}</Badge>
            </span>
          )}
        </p>
        <Button variant="outline" size="sm" onClick={onToggleDetails}>
          {showDetails ? (
            <>
              <EyeOff className="h-4 w-4 mr-2" />
              Ocultar detalhes
            </>
          ) : (
            <>
              <Eye className="h-4 w-4 mr-2" />
              Ver mais detalhes
            </>
          )}
        </Button>
      </div>
      
      <div className="rounded-md border border-border overflow-hidden overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead className="w-[100px]">
                <SortButton field="state">UF</SortButton>
              </TableHead>
              <TableHead>
                <SortButton field="revenue">Vendas</SortButton>
              </TableHead>
              <TableHead>
                <SortButton field="orders">Compras</SortButton>
              </TableHead>
              <TableHead>
                <SortButton field="estimatedSpend">Invest.</SortButton>
              </TableHead>
              <TableHead>
                <SortButton field="spendShare" tooltip="Quanto essa UF representa do investimento total">
                  Spend %
                </SortButton>
              </TableHead>
              <TableHead>
                <SortButton field="revenueShare" tooltip="Quanto essa UF representa da receita total">
                  Sales %
                </SortButton>
              </TableHead>
              <TableHead>
                <SortButton field="efficiencyIndex" tooltip="Sales % ÷ Spend %. >1 = eficiente, <1 = ineficiente">
                  Eficiência
                </SortButton>
              </TableHead>
              <TableHead>
                <SortButton field="marginPct" tooltip="Investimento ÷ Vendas × 100 (quanto menor, melhor)">
                  Margem Ads
                </SortButton>
              </TableHead>
              <TableHead>
                <SortButton field="roas">ROAS</SortButton>
              </TableHead>
              {showDetails && (
                <>
                  <TableHead>
                    <SortButton field="sessions">Sessões</SortButton>
                  </TableHead>
                  <TableHead>
                    <SortButton field="conversionRate" tooltip="Compras ÷ Sessões × 100">
                      CVR %
                    </SortButton>
                  </TableHead>
                  <TableHead>
                    <SortButton field="spendMeta">Meta</SortButton>
                  </TableHead>
                  <TableHead>
                    <SortButton field="spendGoogle">Google</SortButton>
                  </TableHead>
                  <TableHead>
                    <SortButton field="newCustomers">Novos</SortButton>
                  </TableHead>
                  <TableHead>
                    <SortButton field="cac">CAC</SortButton>
                  </TableHead>
                  <TableHead>
                    <SortButton field="cpa">CPA</SortButton>
                  </TableHead>
                  {(costSettings.enableFreight || costSettings.enableCardFees) && (
                    <TableHead>
                      <SortButton field="realMarginPct" tooltip="Margem após deduzir custos operacionais">
                        Margem Real
                      </SortButton>
                    </TableHead>
                  )}
                </>
              )}
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAndSortedData.map((item) => {
              const quadrantConfig = QUADRANT_CONFIG[item.quadrant];
              
              return (
                <TableRow
                  key={item.state}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => onStateClick(item)}
                >
                  <TableCell className="font-medium">
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{item.state}</span>
                        <Badge
                          variant="outline"
                          className={cn("text-[10px] px-1 py-0", quadrantConfig.bgColor, quadrantConfig.borderColor, quadrantConfig.color)}
                        >
                          {quadrantConfig.label}
                        </Badge>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {REGION_NAMES[item.region]}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="font-medium tabular-nums">
                    {formatCurrency(item.revenue)}
                  </TableCell>
                  <TableCell className="tabular-nums">{item.orders}</TableCell>
                  <TableCell className="tabular-nums">{formatCurrency(item.estimatedSpend)}</TableCell>
                  <TableCell className="tabular-nums">{item.spendShare.toFixed(1)}%</TableCell>
                  <TableCell className="tabular-nums">{item.revenueShare.toFixed(1)}%</TableCell>
                  <TableCell>
                    <span className={cn("font-medium tabular-nums", getEfficiencyColor(item.efficiencyIndex))}>
                      {item.efficiencyIndex.toFixed(2)}x
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={getMarginBadgeVariant(item.marginPct)}
                      className={cn(
                        "font-medium tabular-nums",
                        getMarginBadgeVariant(item.marginPct) === "default" && "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
                        getMarginBadgeVariant(item.marginPct) === "secondary" && "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
                        getMarginBadgeVariant(item.marginPct) === "destructive" && "bg-red-500/20 text-red-400 border-red-500/30"
                      )}
                    >
                      {item.marginPct.toFixed(1)}%
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span className={cn(
                      "font-medium tabular-nums",
                      item.roas >= 3 ? "text-emerald-400" : item.roas >= 2 ? "text-yellow-400" : "text-red-400"
                    )}>
                      {item.roas.toFixed(2)}x
                    </span>
                  </TableCell>
                  {showDetails && (
                    <>
                      <TableCell className="tabular-nums">
                        {item.sessions.toLocaleString("pt-BR")}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {item.conversionRate.toFixed(2)}%
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatCurrency(item.spendMeta)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatCurrency(item.spendGoogle)}
                      </TableCell>
                      <TableCell className="tabular-nums">{item.newCustomers}</TableCell>
                      <TableCell className="tabular-nums">
                        {item.cac > 0 ? formatCurrency(item.cac) : "-"}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {item.cpa > 0 ? formatCurrency(item.cpa) : "-"}
                      </TableCell>
                      {(costSettings.enableFreight || costSettings.enableCardFees) && (
                        <TableCell>
                          <span className={cn(
                            "font-medium tabular-nums",
                            item.realMarginPct >= 50 ? "text-emerald-400" : 
                            item.realMarginPct >= 20 ? "text-yellow-400" : "text-red-400"
                          )}>
                            {item.realMarginPct.toFixed(1)}%
                          </span>
                        </TableCell>
                      )}
                    </>
                  )}
                  <TableCell>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
          <TableFooter>
            <TableRow className="bg-muted/50 font-medium">
              <TableCell>TOTAL</TableCell>
              <TableCell className="font-bold tabular-nums">{formatCurrency(totals.revenue)}</TableCell>
              <TableCell className="tabular-nums">{totals.orders}</TableCell>
              <TableCell className="tabular-nums">{formatCurrency(totals.spend)}</TableCell>
              <TableCell className="tabular-nums">100%</TableCell>
              <TableCell className="tabular-nums">100%</TableCell>
              <TableCell className="tabular-nums">1.00x</TableCell>
              <TableCell>
                <span className={getMarginColor(totals.marginPct)}>
                  {totals.marginPct.toFixed(1)}%
                </span>
              </TableCell>
              <TableCell>
                <span className={cn(
                  "font-medium tabular-nums",
                  totals.roas >= 3 ? "text-emerald-400" : totals.roas >= 2 ? "text-yellow-400" : "text-red-400"
                )}>
                  {totals.roas.toFixed(2)}x
                </span>
              </TableCell>
              {showDetails && (
                <>
                  <TableCell className="tabular-nums">{totals.sessions.toLocaleString("pt-BR")}</TableCell>
                  <TableCell className="tabular-nums">{totals.conversionRate.toFixed(2)}%</TableCell>
                  <TableCell className="tabular-nums">{formatCurrency(totals.spendMeta)}</TableCell>
                  <TableCell className="tabular-nums">{formatCurrency(totals.spendGoogle)}</TableCell>
                  <TableCell className="tabular-nums">{totals.newCustomers}</TableCell>
                  <TableCell className="tabular-nums">
                    {totals.cac > 0 ? formatCurrency(totals.cac) : "-"}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {totals.cpa > 0 ? formatCurrency(totals.cpa) : "-"}
                  </TableCell>
                  {(costSettings.enableFreight || costSettings.enableCardFees) && (
                    <TableCell>-</TableCell>
                  )}
                </>
              )}
              <TableCell></TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>
    </div>
  );
}

// Export quadrant counts helper
export function calculateQuadrantCounts(
  data: RegionalPerformanceData[],
  totalRevenue: number,
  totalSpend: number
): Record<QuadrantType, number> {
  const counts: Record<QuadrantType, number> = {
    escalar: 0,
    otimizar: 0,
    testar: 0,
    cortar: 0,
    anomalia: 0,
  };

  if (data.length === 0) return counts;

  const sortedRevenues = [...data].sort((a, b) => a.revenue - b.revenue);
  const mid = Math.floor(sortedRevenues.length / 2);
  const medianRevenue = sortedRevenues.length % 2 !== 0
    ? sortedRevenues[mid].revenue
    : (sortedRevenues[mid - 1].revenue + sortedRevenues[mid].revenue) / 2;

  for (const item of data) {
    const quadrant = getQuadrant(item.revenue, item.marginPct, medianRevenue);
    counts[quadrant]++;
  }

  return counts;
}
