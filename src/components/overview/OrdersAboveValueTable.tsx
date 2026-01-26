import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useOrdersByValueRange } from "@/hooks/useOrdersByValueRange";
import { useOrdersByMonth } from "@/hooks/useOrdersByMonth";
import { DollarSign, Layers, CalendarDays } from "lucide-react";

const formatCurrency = (value: number) =>
  `R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatPercent = (value: number) =>
  `${value.toFixed(1)}%`;

export function OrdersAboveValueTable() {
  const [minValue, setMinValue] = useState<number>(500);
  const [inputValue, setInputValue] = useState<string>("500");
  
  const { data: rangeData, isLoading: rangeLoading } = useOrdersByValueRange(minValue);
  const { data: monthData, isLoading: monthLoading } = useOrdersByMonth(minValue);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/[^\d]/g, "");
    setInputValue(value);
  };

  const handleInputBlur = () => {
    const numValue = parseInt(inputValue, 10);
    if (!isNaN(numValue) && numValue >= 0) {
      setMinValue(numValue);
    } else {
      setInputValue(minValue.toString());
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleInputBlur();
    }
  };

  return (
    <Card className="bg-card/50">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <CardTitle className="text-lg">Pedidos acima de...</CardTitle>
            <CardDescription>
              Análise de pedidos por faixa de valor nos últimos 12 meses
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="minValue" className="text-sm text-muted-foreground whitespace-nowrap">
              Valor mínimo:
            </Label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="minValue"
                type="text"
                value={inputValue}
                onChange={handleInputChange}
                onBlur={handleInputBlur}
                onKeyDown={handleKeyDown}
                className="w-32 pl-9 bg-muted/30"
                placeholder="500"
              />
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
                {Array.from({ length: 6 }).map((_, i) => (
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
                    {rangeData.map((row, index) => (
                      <TableRow 
                        key={row.range}
                        className={index === 0 ? "bg-primary/5 font-medium" : ""}
                      >
                        <TableCell className={index === 0 ? "font-semibold" : ""}>
                          {row.range}
                        </TableCell>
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