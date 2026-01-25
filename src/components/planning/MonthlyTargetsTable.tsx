import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Save, Loader2 } from "lucide-react";
import { useMonthTargets, MonthTarget } from "@/hooks/usePlanningData";
import { MONTHS_PT } from "@/lib/constants";

interface MonthlyTargetsTableProps {
  year: number;
}

export function MonthlyTargetsTable({ year }: MonthlyTargetsTableProps) {
  const { data, isLoading, saveTargets, isSaving } = useMonthTargets(year);
  const [formData, setFormData] = useState<MonthTarget[]>([]);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    // Initialize with 12 months
    const initialData = MONTHS_PT.map((_, index) => {
      const existing = data?.find((d) => d.month === index + 1);
      return {
        account_id: existing?.account_id || "",
        year,
        month: index + 1,
        target_revenue: existing?.target_revenue || 0,
        target_spend: existing?.target_spend || 0,
        target_orders: existing?.target_orders || 0,
        target_sessions: existing?.target_sessions || 0,
      };
    });
    setFormData(initialData);
    setHasChanges(false);
  }, [data, year]);

  const handleChange = (month: number, field: "target_revenue" | "target_spend", value: string) => {
    const numValue = parseFloat(value) || 0;
    setFormData((prev) =>
      prev.map((item) =>
        item.month === month ? { ...item, [field]: numValue } : item
      )
    );
    setHasChanges(true);
  };

  const handleSave = () => {
    saveTargets(formData);
    setHasChanges(false);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const totals = {
    revenue: formData.reduce((sum, m) => sum + m.target_revenue, 0),
    spend: formData.reduce((sum, m) => sum + m.target_spend, 0),
  };

  const totalRoas = totals.spend > 0 ? totals.revenue / totals.spend : 0;

  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Metas Mensais</span>
          {hasChanges && (
            <span className="text-xs text-amber-500 font-normal">Alterações não salvas</span>
          )}
        </CardTitle>
        <CardDescription>
          Defina as metas de faturamento e investimento para cada mês
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-32">Mês</TableHead>
                <TableHead className="text-right">Meta Faturamento</TableHead>
                <TableHead className="text-right">Meta Investimento</TableHead>
                <TableHead className="text-right w-24">ROAS Plano</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {formData.map((item, index) => {
                const roas = item.target_spend > 0 ? item.target_revenue / item.target_spend : 0;
                return (
                  <TableRow key={item.month}>
                    <TableCell className="font-medium">{MONTHS_PT[index]}</TableCell>
                    <TableCell className="text-right">
                      <Input
                        type="number"
                        value={item.target_revenue || ""}
                        onChange={(e) => handleChange(item.month, "target_revenue", e.target.value)}
                        className="text-right w-32 ml-auto"
                        placeholder="0"
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Input
                        type="number"
                        value={item.target_spend || ""}
                        onChange={(e) => handleChange(item.month, "target_spend", e.target.value)}
                        className="text-right w-32 ml-auto"
                        placeholder="0"
                      />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {roas > 0 ? `${roas.toFixed(2)}x` : "-"}
                    </TableCell>
                  </TableRow>
                );
              })}
              <TableRow className="border-t-2 font-bold bg-muted/30">
                <TableCell>TOTAL ANUAL</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCurrency(totals.revenue)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCurrency(totals.spend)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {totalRoas > 0 ? `${totalRoas.toFixed(2)}x` : "-"}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>

        <div className="mt-6 flex justify-end">
          <Button onClick={handleSave} disabled={isSaving || !hasChanges}>
            {isSaving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Salvar Metas
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
