import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { StateConversionItem } from "@/hooks/useTrafficAnalysis";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, ChevronUp, ChevronDown } from "lucide-react";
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

  const filteredData = useMemo(() => {
    let result = data.filter((item) =>
      item.state.toLowerCase().includes(search.toLowerCase())
    );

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
  }, [data, search, sortKey, sortDirection]);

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
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <CardTitle className="text-base">Conversão por Estado</CardTitle>
            <CardDescription>Taxa de conversão por unidade federativa</CardDescription>
          </div>
          <div className="relative w-full sm:w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar estado..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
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
                    Sessões <SortIcon column="sessions" />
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
                    Taxa de Conversão <SortIcon column="conversionRate" />
                  </div>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                    Nenhum estado encontrado.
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
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {item.sessions !== null ? `${item.conversionRate.toFixed(2)}%` : "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {filteredData.some(d => d.sessions === null) && (
          <p className="text-xs text-muted-foreground mt-4">
            * Execute um novo sync do GA4 para obter dados de sessões por região.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
