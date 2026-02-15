import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useOrdersByValueRange } from "@/hooks/useOrdersByValueRange";
import { useOrdersByMonth } from "@/hooks/useOrdersByMonth";
import { Layers, CalendarDays, ChevronDown } from "lucide-react";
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
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState(breakpoints.join(", "));
  const [thresholdValue, setThresholdValue] = useState(500);
  const [thresholdInput, setThresholdInput] = useState("500");

  const { data: rangeData, isLoading: rangeLoading } = useOrdersByValueRange(breakpoints);
  const { data: monthData, isLoading: monthLoading } = useOrdersByMonth(thresholdValue);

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

  const applyThreshold = () => {
    const val = Number(thresholdInput);
    if (!isNaN(val) && val >= 0) {
      setThresholdValue(val);
    } else {
      setThresholdInput(String(thresholdValue));
    }
  };

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card className="bg-card/50">
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-muted/30 transition-colors">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">Pedidos por Faixa de Valor</CardTitle>
                <CardDescription>
                  Análise de pedidos por faixa de valor nos últimos 12 meses
                </CardDescription>
              </div>
              <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
            </div>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent>
            {/* Breakpoints editor */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-4">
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
                  placeholder="100 (passo) ou 0, 100, 250, 500"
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
                {/* Independent threshold input */}
                <div className="flex items-center gap-2 mb-4">
                  <Label htmlFor="threshold" className="text-xs text-muted-foreground whitespace-nowrap">
                    Pedidos acima de R$
                  </Label>
                  <Input
                    id="threshold"
                    type="number"
                    value={thresholdInput}
                    onChange={(e) => setThresholdInput(e.target.value)}
                    onBlur={applyThreshold}
                    onKeyDown={(e) => { if (e.key === "Enter") applyThreshold(); }}
                    className="w-28 bg-muted/30 text-sm"
                    min={0}
                  />
                </div>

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
                          <TableHead className="text-right">Acima de R${thresholdValue.toLocaleString('pt-BR')}</TableHead>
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
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
