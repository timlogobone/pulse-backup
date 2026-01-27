import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { ArrowUpDown, ArrowUp, ArrowDown, Search } from "lucide-react";
import { RegionItem, StateItem } from "@/hooks/useSalesAnalysis";
import { VariationBadge } from "@/components/shared/VariationBadge";

interface SalesRegionStateTablesProps {
  byRegion: RegionItem[];
  byStateDetailed: StateItem[];
  compByRegion?: Map<string, { revenue: number; orders: number }>;
  compByState?: Map<string, { revenue: number; orders: number }>;
  isLoading: boolean;
}

type SortDirection = "asc" | "desc" | null;
type RegionSortKey = "region" | "revenue" | "orders" | "avgShipping" | "pctTotal";
type StateSortKey = "state" | "revenue" | "orders" | "avgShipping" | "totalRevenue" | "pctTotal";

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(value);
};

const formatNumber = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 0,
  }).format(value);
};

const formatPercent = (value: number) => {
  if (isNaN(value) || !isFinite(value)) return "0.0%";
  return `${value.toFixed(1)}%`;
};

function SortIcon({ direction }: { direction: SortDirection }) {
  if (direction === "asc") return <ArrowUp className="h-3 w-3 ml-1" />;
  if (direction === "desc") return <ArrowDown className="h-3 w-3 ml-1" />;
  return <ArrowUpDown className="h-3 w-3 ml-1 opacity-50" />;
}

export function SalesRegionStateTables({
  byRegion,
  byStateDetailed,
  compByRegion,
  compByState,
  isLoading,
}: SalesRegionStateTablesProps) {
  // Region table state
  const [regionSearch, setRegionSearch] = useState("");
  const [regionSortKey, setRegionSortKey] = useState<RegionSortKey | null>(null);
  const [regionSortDir, setRegionSortDir] = useState<SortDirection>(null);

  // State table state
  const [stateSearch, setStateSearch] = useState("");
  const [stateSortKey, setStateSortKey] = useState<StateSortKey | null>(null);
  const [stateSortDir, setStateSortDir] = useState<SortDirection>(null);

  // Calculate totals for % calculation
  const regionTotal = useMemo(() => 
    byRegion.reduce((sum, r) => sum + r.revenue, 0)
  , [byRegion]);
  
  const stateTotal = useMemo(() => 
    byStateDetailed.reduce((sum, s) => sum + s.revenue, 0)
  , [byStateDetailed]);

  // Handle sort toggle
  const handleRegionSort = (key: RegionSortKey) => {
    if (regionSortKey === key) {
      if (regionSortDir === "asc") setRegionSortDir("desc");
      else if (regionSortDir === "desc") { setRegionSortKey(null); setRegionSortDir(null); }
      else setRegionSortDir("asc");
    } else {
      setRegionSortKey(key);
      setRegionSortDir("asc");
    }
  };

  const handleStateSort = (key: StateSortKey) => {
    if (stateSortKey === key) {
      if (stateSortDir === "asc") setStateSortDir("desc");
      else if (stateSortDir === "desc") { setStateSortKey(null); setStateSortDir(null); }
      else setStateSortDir("asc");
    } else {
      setStateSortKey(key);
      setStateSortDir("asc");
    }
  };

  // Filtered & sorted region data with % total
  const filteredRegions = useMemo(() => {
    let data = byRegion.map(r => ({
      ...r,
      pctTotal: regionTotal > 0 ? (r.revenue / regionTotal) * 100 : 0,
    }));
    
    if (regionSearch) {
      const search = regionSearch.toLowerCase();
      data = data.filter(r => r.region.toLowerCase().includes(search));
    }
    
    if (regionSortKey && regionSortDir) {
      data.sort((a, b) => {
        const aVal = a[regionSortKey];
        const bVal = b[regionSortKey];
        if (typeof aVal === "string") {
          return regionSortDir === "asc" 
            ? aVal.localeCompare(bVal as string) 
            : (bVal as string).localeCompare(aVal);
        }
        return regionSortDir === "asc" 
          ? (aVal as number) - (bVal as number) 
          : (bVal as number) - (aVal as number);
      });
    }
    
    return data;
  }, [byRegion, regionSearch, regionSortKey, regionSortDir, regionTotal]);

  // Filtered & sorted state data with % total
  const filteredStates = useMemo(() => {
    let data = byStateDetailed.map(s => ({
      ...s,
      pctTotal: stateTotal > 0 ? (s.revenue / stateTotal) * 100 : 0,
    }));
    
    if (stateSearch) {
      const search = stateSearch.toLowerCase();
      data = data.filter(s => s.state.toLowerCase().includes(search));
    }
    
    if (stateSortKey && stateSortDir) {
      data.sort((a, b) => {
        const aVal = a[stateSortKey];
        const bVal = b[stateSortKey];
        if (typeof aVal === "string") {
          return stateSortDir === "asc" 
            ? aVal.localeCompare(bVal as string) 
            : (bVal as string).localeCompare(aVal);
        }
        return stateSortDir === "asc" 
          ? (aVal as number) - (bVal as number) 
          : (bVal as number) - (aVal as number);
      });
    }
    
    return data;
  }, [byStateDetailed, stateSearch, stateSortKey, stateSortDir, stateTotal]);

  // Calculate totals from filtered data
  const regionTotals = useMemo(() => {
    return filteredRegions.reduce(
      (acc, r) => ({
        revenue: acc.revenue + r.revenue,
        orders: acc.orders + r.orders,
        shipping: acc.shipping + r.avgShipping * r.orders,
      }),
      { revenue: 0, orders: 0, shipping: 0 }
    );
  }, [filteredRegions]);

  const stateTotals = useMemo(() => {
    return filteredStates.reduce(
      (acc, s) => ({
        revenue: acc.revenue + s.revenue,
        orders: acc.orders + s.orders,
        shipping: acc.shipping + s.avgShipping * s.orders,
        totalRevenue: acc.totalRevenue + s.totalRevenue,
      }),
      { revenue: 0, orders: 0, shipping: 0, totalRevenue: 0 }
    );
  }, [filteredStates]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-card/50">
          <CardHeader className="pb-2">
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[300px] w-full" />
          </CardContent>
        </Card>
        <Card className="bg-card/50">
          <CardHeader className="pb-2">
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[300px] w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Sales by Region */}
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-4">
            <CardTitle className="text-base font-medium">Vendas por Região</CardTitle>
            <div className="relative w-40">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Buscar região..."
                value={regionSearch}
                onChange={(e) => setRegionSearch(e.target.value)}
                className="h-8 pl-7 text-xs bg-background"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <Table>
              <TableHeader className="sticky top-0 bg-card z-10">
                <TableRow className="border-border/50 hover:bg-transparent">
                  <TableHead 
                    className="text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground"
                    onClick={() => handleRegionSort("region")}
                  >
                    <div className="flex items-center">
                      Região
                      <SortIcon direction={regionSortKey === "region" ? regionSortDir : null} />
                    </div>
                  </TableHead>
                  <TableHead 
                    className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                    onClick={() => handleRegionSort("revenue")}
                  >
                    <div className="flex items-center justify-end">
                      Lucro Bruto
                      <SortIcon direction={regionSortKey === "revenue" ? regionSortDir : null} />
                    </div>
                  </TableHead>
                  <TableHead 
                    className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                    onClick={() => handleRegionSort("pctTotal")}
                  >
                    <div className="flex items-center justify-end">
                      % Total
                      <SortIcon direction={regionSortKey === "pctTotal" ? regionSortDir : null} />
                    </div>
                  </TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">
                    Var.
                  </TableHead>
                  <TableHead 
                    className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                    onClick={() => handleRegionSort("orders")}
                  >
                    <div className="flex items-center justify-end">
                      Pedidos
                      <SortIcon direction={regionSortKey === "orders" ? regionSortDir : null} />
                    </div>
                  </TableHead>
                  <TableHead 
                    className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                    onClick={() => handleRegionSort("avgShipping")}
                  >
                    <div className="flex items-center justify-end">
                      Frete Médio
                      <SortIcon direction={regionSortKey === "avgShipping" ? regionSortDir : null} />
                    </div>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRegions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                      {regionSearch ? "Nenhuma região encontrada" : "Sem dados disponíveis"}
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {filteredRegions.map((region, index) => {
                      const compData = compByRegion?.get(region.region);
                      return (
                        <TableRow key={index} className="border-border/50">
                          <TableCell className="text-sm font-medium">{region.region}</TableCell>
                          <TableCell className="text-sm text-right tabular-nums">
                            {formatCurrency(region.revenue)}
                          </TableCell>
                          <TableCell className="text-sm text-right tabular-nums text-muted-foreground">
                            {formatPercent(region.pctTotal)}
                          </TableCell>
                          <TableCell className="text-sm text-right">
                            <VariationBadge 
                              current={region.revenue} 
                              previous={compData?.revenue || 0} 
                            />
                          </TableCell>
                          <TableCell className="text-sm text-right tabular-nums">
                            {formatNumber(region.orders)}
                          </TableCell>
                          <TableCell className="text-sm text-right tabular-nums">
                            {formatCurrency(region.avgShipping)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {/* Totals row */}
                    <TableRow className="border-border/50 bg-muted/30 font-medium">
                      <TableCell className="text-sm font-semibold">Totais</TableCell>
                      <TableCell className="text-sm text-right tabular-nums font-semibold">
                        {formatCurrency(regionTotals.revenue)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums font-semibold text-muted-foreground">
                        100%
                      </TableCell>
                      <TableCell className="text-sm text-right">—</TableCell>
                      <TableCell className="text-sm text-right tabular-nums font-semibold">
                        {formatNumber(regionTotals.orders)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums font-semibold">
                        {formatCurrency(regionTotals.orders > 0 ? regionTotals.shipping / regionTotals.orders : 0)}
                      </TableCell>
                    </TableRow>
                  </>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Sales by State */}
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-4">
            <CardTitle className="text-base font-medium">Vendas por Estado</CardTitle>
            <div className="relative w-40">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Buscar estado..."
                value={stateSearch}
                onChange={(e) => setStateSearch(e.target.value)}
                className="h-8 pl-7 text-xs bg-background"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <Table>
              <TableHeader className="sticky top-0 bg-card z-10">
                <TableRow className="border-border/50 hover:bg-transparent">
                  <TableHead 
                    className="text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground"
                    onClick={() => handleStateSort("state")}
                  >
                    <div className="flex items-center">
                      Estado
                      <SortIcon direction={stateSortKey === "state" ? stateSortDir : null} />
                    </div>
                  </TableHead>
                  <TableHead 
                    className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                    onClick={() => handleStateSort("revenue")}
                  >
                    <div className="flex items-center justify-end">
                      Lucro Bruto
                      <SortIcon direction={stateSortKey === "revenue" ? stateSortDir : null} />
                    </div>
                  </TableHead>
                  <TableHead 
                    className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                    onClick={() => handleStateSort("pctTotal")}
                  >
                    <div className="flex items-center justify-end">
                      % Total
                      <SortIcon direction={stateSortKey === "pctTotal" ? stateSortDir : null} />
                    </div>
                  </TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">
                    Var.
                  </TableHead>
                  <TableHead 
                    className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                    onClick={() => handleStateSort("orders")}
                  >
                    <div className="flex items-center justify-end">
                      Pedidos
                      <SortIcon direction={stateSortKey === "orders" ? stateSortDir : null} />
                    </div>
                  </TableHead>
                  <TableHead 
                    className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground"
                    onClick={() => handleStateSort("avgShipping")}
                  >
                    <div className="flex items-center justify-end">
                      Frete Médio
                      <SortIcon direction={stateSortKey === "avgShipping" ? stateSortDir : null} />
                    </div>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStates.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                      {stateSearch ? "Nenhum estado encontrado" : "Sem dados disponíveis"}
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {filteredStates.map((state, index) => {
                      const compData = compByState?.get(state.state);
                      return (
                        <TableRow key={index} className="border-border/50">
                          <TableCell className="text-sm font-medium">{state.state}</TableCell>
                          <TableCell className="text-sm text-right tabular-nums">
                            {formatCurrency(state.revenue)}
                          </TableCell>
                          <TableCell className="text-sm text-right tabular-nums text-muted-foreground">
                            {formatPercent(state.pctTotal)}
                          </TableCell>
                          <TableCell className="text-sm text-right">
                            <VariationBadge 
                              current={state.revenue} 
                              previous={compData?.revenue || 0} 
                            />
                          </TableCell>
                          <TableCell className="text-sm text-right tabular-nums">
                            {formatNumber(state.orders)}
                          </TableCell>
                          <TableCell className="text-sm text-right tabular-nums">
                            {formatCurrency(state.avgShipping)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {/* Totals row */}
                    <TableRow className="border-border/50 bg-muted/30 font-medium">
                      <TableCell className="text-sm font-semibold">Totais</TableCell>
                      <TableCell className="text-sm text-right tabular-nums font-semibold">
                        {formatCurrency(stateTotals.revenue)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums font-semibold text-muted-foreground">
                        100%
                      </TableCell>
                      <TableCell className="text-sm text-right">—</TableCell>
                      <TableCell className="text-sm text-right tabular-nums font-semibold">
                        {formatNumber(stateTotals.orders)}
                      </TableCell>
                      <TableCell className="text-sm text-right tabular-nums font-semibold">
                        {formatCurrency(stateTotals.orders > 0 ? stateTotals.shipping / stateTotals.orders : 0)}
                      </TableCell>
                    </TableRow>
                  </>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
