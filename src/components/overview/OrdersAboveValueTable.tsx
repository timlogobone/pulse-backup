import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { useOrdersByValueRange } from "@/hooks/useOrdersByValueRange";
import { useOrdersByMonth } from "@/hooks/useOrdersByMonth";
import { Layers, CalendarDays } from "lucide-react";
import { PRESETS, parseBreakpointsInput } from "@/lib/ticketRanges";

const formatCurrency = (value: number) =>
  `R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatPercent = (value: number) =>
  `${value.toFixed(1)}%`;

interface OrdersAboveValueTableProps {
  breakpoints: number[];
  onBreakpointsChange: (bp: number[]) => void;
}

export function OrdersAboveValueTable({ breakpoints, onBreakpointsChange }: OrdersAboveValueTableProps) {
  const [inputValue, setInputValue] = useState(breakpoints.join(", "));
  const minValue = breakpoints[0] || 0;

  const { data: rangeData, isLoading: rangeLoading } = useOrdersByValueRange(breakpoints);
  const { data: monthData, isLoading: monthLoading } = useOrdersByMonth(minValue);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
  };

  const applyInput = () => {
    const parsed = parseBreakpointsInput(inputValue);
    if (parsed) {
      onBreakpointsChange(parsed);
      setInputValue(parsed.join(", "));
    } else {
      setInputValue(breakpoints.join(", "));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") applyInput();
  };

  const applyPreset = (bp: number[]) => {
    onBreakpointsChange(bp);
    setInputValue(bp.join(", "));
  };

  return (
    <Card className="bg-card/50">
      <CardHeader>
        <div className="flex flex-col gap-3">
          <div>
            <CardTitle className="text-lg">Pedidos por Faixa de Valor</CardTitle>
            <CardDescription>
              Análise de pedidos por faixa de valor nos últimos 12 meses
            </CardDescription>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="flex items-center gap-2 flex-1">
              <Label htmlFor="breakpoints" className="text-xs text-muted-foreground whitespace-nowrap">
                Faixas:
              </Label>
              <Input
                id="breakpoints"
                type="text"
                value={inputValue}
                onChange={handleInputChange}
                onBlur={applyInput}
                onKeyDown={handleKeyDown}
                className="flex-1 bg-muted/30 text-sm"
                placeholder="0, 100, 250, 500, 1000"
              />
            </div>
            <div className="flex items-center gap-1.5">
              {PRESETS.map((p) => (
                <Button
                  key={p.label}
                  variant="outline"
                  size="sm"
                  className="text-xs h-8 px-2.5"
                  onClick={() => applyPreset(p.breakpoints)}
                >
                  {p.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="range" className="w-full">
          <TabsList className="mb-4">
            <TabsTrigger value="range" className="gap-2">
              <Layers className="h-4 w-4" />
              Por Faixa de Valor
            </TabsTrigger>
            <TabsTrigger value="month" className="gap-2">
              <CalendarDays className="h-4 w-4" />
              Por Mês
            </TabsTrigger>
          </TabsList>

          <TabsContent value="range">
            {rangeLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : !rangeData || rangeData.length === 0 ? (
              <div className="flex items-center justify-center h-32 text-muted-foreground">
                Nenhum dado disponível
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Faixa de Valor</TableHead>
                      <TableHead className="text-right">Qtd. Pedidos</TableHead>
                      <TableHead className="text-right">% do Total</TableHead>
                      <TableHead className="text-right">Valor Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rangeData.map((row) => (
                      <TableRow key={row.range}>
                        <TableCell>{row.range}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.count.toLocaleString('pt-BR')}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatPercent(row.percentOfTotal)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCurrency(row.total)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          <TabsContent value="month">
            {monthLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : !monthData || monthData.length === 0 ? (
              <div className="flex items-center justify-center h-32 text-muted-foreground">
                Nenhum dado disponível
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mês</TableHead>
                      <TableHead className="text-right">Total Pedidos</TableHead>
                      <TableHead className="text-right">Acima de {formatCurrency(minValue).replace('R$ ', 'R$')}</TableHead>
                      <TableHead className="text-right">% Acima</TableHead>
                      <TableHead className="text-right">Valor Acima</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {monthData.map((row) => (
                      <TableRow key={`${row.year}-${row.monthNum}`}>
                        <TableCell className="font-medium capitalize">
                          {row.month}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.count.toLocaleString('pt-BR')}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.aboveThreshold.toLocaleString('pt-BR')}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatPercent(row.percentAbove)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCurrency(row.aboveThresholdTotal)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
