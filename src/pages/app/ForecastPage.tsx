import React, { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useForecast } from "@/hooks/useForecast";
import { Loader2, Save, RefreshCw, TrendingUp, Calendar } from "lucide-react";
import { toast } from "sonner";

export default function ForecastPage() {
  const today = new Date();
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const { data, isLoading, saveModel, isSaving } = useForecast(selectedYear);

  const handleSaveModel = () => {
    if (data) {
      saveModel(data.avgShares, {
        onSuccess: () => toast.success("Modelo salvo com sucesso!"),
        onError: () => toast.error("Erro ao salvar modelo"),
      });
    }
  };

  const formatPercent = (value: number) => `${(value * 100).toFixed(1)}%`;
  const formatCurrency = (value: number) =>
    value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <PageHeader title="Forecast" description="Modelo de distribuição semanal baseado no histórico YTD">
        <div className="flex items-center gap-2">
          <Select value={selectedYear.toString()} onValueChange={(v) => setSelectedYear(parseInt(v))}>
            <SelectTrigger className="w-24">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[selectedYear - 1, selectedYear, selectedYear + 1].map((year) => (
                <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </PageHeader>

      {data && (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="glass-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-foreground/70">Meses Fechados</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{data.closedMonths.length}</div>
                <p className="text-xs text-foreground/60">de 12 meses</p>
              </CardContent>
            </Card>

            {["W1", "W2", "W3", "W4"].map((week, idx) => {
              const shareKey = `w${idx + 1}` as "w1" | "w2" | "w3" | "w4";
              return (
                <Card key={week} className="glass-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-foreground/70">Média {week}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-foreground">{formatPercent(data.avgShares[shareKey])}</div>
                    <p className="text-xs text-foreground/60">do faturamento mensal</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Current Model Status */}
          <Card className="glass-card">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    Modelo de Distribuição Semanal
                  </CardTitle>
                  <CardDescription>
                    {data.currentModel
                      ? `Modelo atual baseado em ${data.currentModel.months_included} meses`
                      : "Nenhum modelo salvo para este ano"}
                  </CardDescription>
                </div>
                <Button onClick={handleSaveModel} disabled={isSaving || data.closedMonths.length === 0}>
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Save className="h-4 w-4 mr-2" />
                  )}
                  Salvar Modelo YTD
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-4">
                {["W1", "W2", "W3", "W4"].map((week, idx) => {
                  const shareKey = `w${idx + 1}_share` as "w1_share" | "w2_share" | "w3_share" | "w4_share";
                  const avgKey = `w${idx + 1}` as "w1" | "w2" | "w3" | "w4";
                  const currentValue = data.currentModel?.[shareKey];
                  const newValue = data.avgShares[avgKey];
                  const hasChange = currentValue !== null && Math.abs((currentValue || 0) - newValue) > 0.005;

                  return (
                    <div key={week} className="p-4 rounded-lg border border-border/50 bg-muted/20">
                      <div className="text-sm text-foreground/70 mb-1">{week}</div>
                      <div className="flex items-center gap-2">
                        <span className="text-xl font-bold text-foreground">{formatPercent(newValue)}</span>
                        {currentValue !== null && (
                          <Badge variant={hasChange ? "secondary" : "outline"} className="text-xs">
                            {hasChange ? `era ${formatPercent(currentValue)}` : "atual"}
                          </Badge>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Monthly Breakdown Table */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Distribuição por Mês
              </CardTitle>
              <CardDescription>
                Faturamento e % de cada semana nos meses fechados de {selectedYear}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.monthlyData.length === 0 ? (
                <div className="text-center py-8 text-foreground/60">
                  <RefreshCw className="h-8 w-8 mx-auto mb-2 text-foreground/40" />
                  <p>Nenhum mês fechado ainda em {selectedYear}</p>
                  <p className="text-sm text-foreground/50">Os dados aparecerão conforme os meses forem fechando</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Mês</TableHead>
                        <TableHead className="text-right">W1 (1-7)</TableHead>
                        <TableHead className="text-right">W2 (8-14)</TableHead>
                        <TableHead className="text-right">W3 (15-21)</TableHead>
                        <TableHead className="text-right">W4 (22+)</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.monthlyData.map((month) => (
                        <TableRow key={month.month}>
                          <TableCell className="font-medium">{month.monthName}</TableCell>
                          <TableCell className="text-right">
                            <div className="text-foreground">{formatCurrency(month.w1Revenue)}</div>
                            <div className="text-xs text-foreground/60">{formatPercent(month.w1Share)}</div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="text-foreground">{formatCurrency(month.w2Revenue)}</div>
                            <div className="text-xs text-foreground/60">{formatPercent(month.w2Share)}</div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="text-foreground">{formatCurrency(month.w3Revenue)}</div>
                            <div className="text-xs text-foreground/60">{formatPercent(month.w3Share)}</div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="text-foreground">{formatCurrency(month.w4Revenue)}</div>
                            <div className="text-xs text-foreground/60">{formatPercent(month.w4Share)}</div>
                          </TableCell>
                          <TableCell className="text-right font-semibold text-foreground">
                            {formatCurrency(month.totalRevenue)}
                          </TableCell>
                        </TableRow>
                      ))}
                      {/* Average Row */}
                      <TableRow className="bg-muted/30 font-semibold">
                        <TableCell>Média YTD</TableCell>
                        <TableCell className="text-right">{formatPercent(data.avgShares.w1)}</TableCell>
                        <TableCell className="text-right">{formatPercent(data.avgShares.w2)}</TableCell>
                        <TableCell className="text-right">{formatPercent(data.avgShares.w3)}</TableCell>
                        <TableCell className="text-right">{formatPercent(data.avgShares.w4)}</TableCell>
                        <TableCell className="text-right">100%</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </AppLayout>
  );
}
