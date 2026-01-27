import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { StateConversionItem } from "@/hooks/useTrafficAnalysis";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, ChevronUp, ChevronDown, Filter } from "lucide-react";
import { cn } from "@/lib/utils";

interface TrafficStateConversionTableProps {
  data: StateConversionItem[];
  isLoading: boolean;
}

type SortKey = "state" | "sessions" | "orders" | "conversionRate";
type SortDirection = "asc" | "desc";

export function TrafficStateConversionTable({ data, isLoading }: TrafficStateConversionTableProps) {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("orders");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [minSessions, setMinSessions] = useState<number>(0);

  const filteredData = useMemo(() => {
    let result = data.filter((item) =>
      item.state.toLowerCase().includes(search.toLowerCase())
    );

    // Filter by minimum sessions
    if (minSessions > 0) {
      result = result.filter(item => 
        item.sessions !== null && item.sessions >= minSessions
      );
    }

    result.sort((a, b) => {
      const aValue = a[sortKey] ?? 0;
      const bValue = b[sortKey] ?? 0;
      
      if (typeof aValue === "string" && typeof bValue === "string") {
        return sortDirection === "asc" 
          ? aValue.localeCompare(bValue) 
          : bValue.localeCompare(aValue);
      }
      
      return sortDirection === "asc" 
        ? (aValue as number) - (bValue as number) 
        : (bValue as number) - (aValue as number);
    });

    return result;
  }, [data, search, sortKey, sortDirection, minSessions]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDirection("desc");
    }
  };

  const SortIcon = ({ column }: { column: SortKey }) => {
    if (sortKey !== column) return null;
    return sortDirection === "asc" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Conversão por Estado</CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[300px] w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4">
          <div>
            <CardTitle className="text-base">Conversão por Estado</CardTitle>
            <CardDescription>Taxa de conversão por unidade federativa (Sessões GA4 → Pedidos Wbuy)</CardDescription>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar estado..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground whitespace-nowrap">Mín. sessões:</span>
              <Input
                type="number"
                min={0}
                value={minSessions || ""}
                onChange={(e) => setMinSessions(Number(e.target.value) || 0)}
                placeholder="0"
                className="w-20"
              />
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto max-h-[400px]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead 
                  className="cursor-pointer hover:text-foreground sticky top-0 bg-background"
                  onClick={() => handleSort("state")}
                >
                  <div className="flex items-center gap-1">
                    Estado <SortIcon column="state" />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-right cursor-pointer hover:text-foreground sticky top-0 bg-background"
                  onClick={() => handleSort("sessions")}
                >
                  <div className="flex items-center justify-end gap-1">
                    Sessões (GA4) <SortIcon column="sessions" />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-right cursor-pointer hover:text-foreground sticky top-0 bg-background"
                  onClick={() => handleSort("orders")}
                >
                  <div className="flex items-center justify-end gap-1">
                    Pedidos (Pagos) <SortIcon column="orders" />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-right cursor-pointer hover:text-foreground sticky top-0 bg-background"
                  onClick={() => handleSort("conversionRate")}
                >
                  <div className="flex items-center justify-end gap-1">
                    Taxa Conv. <SortIcon column="conversionRate" />
                  </div>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                    {minSessions > 0 
                      ? `Nenhum estado com ${minSessions}+ sessões encontrado.`
                      : "Nenhum estado encontrado."
                    }
                  </TableCell>
                </TableRow>
              ) : (
                filteredData.map((item, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="font-medium">{item.state}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {item.sessions !== null ? item.sessions.toLocaleString("pt-BR") : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.orders.toLocaleString("pt-BR")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.sessions !== null && item.sessions > 0 ? (
                        <span className={cn(
                          "font-medium",
                          item.conversionRate >= 2 && "text-success",
                          item.conversionRate < 0.5 && item.conversionRate > 0 && "text-destructive"
                        )}>
                          {item.conversionRate.toFixed(2)}%
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {filteredData.some(d => d.sessions === null) && (
          <p className="text-xs text-muted-foreground mt-4">
            * Sessões por região requerem dados do GA4 com dimensão region. Execute um sync do GA4 para popular.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
