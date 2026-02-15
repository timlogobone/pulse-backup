import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { ProductItem } from "@/hooks/useProductAnalysis";

interface Props {
  data: ProductItem[];
  isLoading: boolean;
}

type SortDir = "asc" | "desc" | null;
type SortKey = "name" | "quantity" | "totalValue" | "avgPrice" | "sharePct";

const fmtC = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 }).format(v);
const fmtN = (v: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(v);

function SortIcon({ dir }: { dir: SortDir }) {
  if (dir === "asc") return <ArrowUp className="h-3 w-3 ml-1" />;
  if (dir === "desc") return <ArrowDown className="h-3 w-3 ml-1" />;
  return <ArrowUpDown className="h-3 w-3 ml-1 opacity-50" />;
}

export function SalesTopSKUsTable({ data, isLoading }: Props) {
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>(null);

  const totalRevenue = useMemo(() => data.reduce((s, d) => s + d.totalValue, 0), [data]);

  const enriched = useMemo(() => {
    return data.map(d => ({
      ...d,
      sharePct: totalRevenue > 0 ? (d.totalValue / totalRevenue) * 100 : 0,
    }));
  }, [data, totalRevenue]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      if (sortDir === "asc") setSortDir("desc");
      else if (sortDir === "desc") { setSortKey(null); setSortDir(null); }
      else setSortDir("asc");
    } else { setSortKey(key); setSortDir("asc"); }
  };

  const sorted = useMemo(() => {
    const s = [...enriched];
    if (sortKey && sortDir) {
      s.sort((a, b) => {
        const av = a[sortKey as keyof typeof a], bv = b[sortKey as keyof typeof b];
        if (typeof av === "string") return sortDir === "asc" ? (av as string).localeCompare(bv as string) : (bv as string).localeCompare(av as string);
        return sortDir === "asc" ? (av as number) - (bv as number) : (bv as number) - (av as number);
      });
    }
    return s;
  }, [enriched, sortKey, sortDir]);

  // Pareto analysis
  const paretoInfo = useMemo(() => {
    if (data.length === 0) return null;
    const sortedByRev = [...data].sort((a, b) => b.totalValue - a.totalValue);
    let cumulative = 0;
    const top10Idx = Math.min(10, sortedByRev.length);
    const top20Idx = Math.min(20, sortedByRev.length);
    
    const top10Rev = sortedByRev.slice(0, top10Idx).reduce((s, d) => s + d.totalValue, 0);
    const top20Rev = sortedByRev.slice(0, top20Idx).reduce((s, d) => s + d.totalValue, 0);
    
    return {
      top10Pct: totalRevenue > 0 ? (top10Rev / totalRevenue) * 100 : 0,
      top20Pct: totalRevenue > 0 ? (top20Rev / totalRevenue) * 100 : 0,
      totalSKUs: data.length,
    };
  }, [data, totalRevenue]);

  if (isLoading) return (
    <Card className="bg-card/50"><CardHeader className="pb-2"><Skeleton className="h-5 w-48" /></CardHeader>
      <CardContent><Skeleton className="h-[300px] w-full" /></CardContent></Card>
  );

  return (
    <TooltipProvider>
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-medium">Top SKUs por Receita</CardTitle>
            <div className="flex items-center gap-3">
              {paretoInfo && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>Top 10 = <strong className="text-foreground">{paretoInfo.top10Pct.toFixed(1)}%</strong></span>
                  <span className="text-border">|</span>
                  <span>Top 20 = <strong className="text-foreground">{paretoInfo.top20Pct.toFixed(1)}%</strong></span>
                  <span className="text-border">|</span>
                  <span>{paretoInfo.totalSKUs} SKUs</span>
                </div>
              )}
              <Tooltip>
                <TooltipTrigger asChild>
                  <HelpCircle className="h-4 w-4 text-muted-foreground/50 hover:text-muted-foreground cursor-help" />
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs">
                  <p className="text-xs"><strong>% Receita:</strong> participação individual do SKU na receita total.<br/><strong>Acum.:</strong> percentual acumulado — soma das participações do 1º até o SKU atual (ordenado por receita). Quando atinge 80% (destacado em cor), indica que os SKUs acima dessa linha concentram a maior parte do faturamento (Análise Pareto).</p>
                </TooltipContent>
              </Tooltip>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border/50 hover:bg-transparent">
                  <TableHead className="text-xs font-medium text-muted-foreground w-8">#</TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => handleSort("name")}>
                    <div className="flex items-center">Produto<SortIcon dir={sortKey === "name" ? sortDir : null} /></div>
                  </TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground" onClick={() => handleSort("totalValue")}>
                    <div className="flex items-center justify-end">Receita<SortIcon dir={sortKey === "totalValue" ? sortDir : null} /></div>
                  </TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground" onClick={() => handleSort("quantity")}>
                    <div className="flex items-center justify-end">Qtd<SortIcon dir={sortKey === "quantity" ? sortDir : null} /></div>
                  </TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground" onClick={() => handleSort("avgPrice")}>
                    <div className="flex items-center justify-end">Ticket<SortIcon dir={sortKey === "avgPrice" ? sortDir : null} /></div>
                  </TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right cursor-pointer hover:text-foreground" onClick={() => handleSort("sharePct")}>
                    <div className="flex items-center justify-end">% Receita<SortIcon dir={sortKey === "sharePct" ? sortDir : null} /></div>
                  </TableHead>
                  <TableHead className="text-xs font-medium text-muted-foreground text-right">Acum.</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">Sem dados</TableCell></TableRow>
                ) : (() => {
                  let cumPct = 0;
                  return sorted.map((item, i) => {
                    cumPct += item.sharePct;
                    return (
                      <TableRow key={i} className="border-border/50">
                        <TableCell className="text-xs text-muted-foreground">{i + 1}</TableCell>
                        <TableCell className="text-sm font-medium max-w-[200px] truncate">{item.name}</TableCell>
                        <TableCell className="text-sm text-right tabular-nums">{fmtC(item.totalValue)}</TableCell>
                        <TableCell className="text-sm text-right tabular-nums">{fmtN(item.quantity)}</TableCell>
                        <TableCell className="text-sm text-right tabular-nums">{fmtC(item.avgPrice)}</TableCell>
                        <TableCell className="text-sm text-right tabular-nums">{item.sharePct.toFixed(1)}%</TableCell>
                        <TableCell className="text-sm text-right tabular-nums">
                          <span className={cn(cumPct >= 80 ? "text-chart-3" : "text-muted-foreground")}>{cumPct.toFixed(1)}%</span>
                        </TableCell>
                      </TableRow>
                    );
                  });
                })()}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
