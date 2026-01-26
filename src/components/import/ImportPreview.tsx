import React from "react";
import { AlertCircle, CheckCircle2, Download } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { ParseResult } from "@/hooks/useImportKpi";

interface ImportPreviewProps {
  result: ParseResult;
  onImport: () => void;
  onCancel: () => void;
  onDownloadTemplate: () => void;
  isImporting?: boolean;
}

const FIELD_LABELS: Record<string, string> = {
  date: "Data",
  orders_captured: "Pedidos Captados",
  orders_paid: "Pedidos Faturados",
  revenue_products_captured: "Receita Captada",
  revenue_products: "Receita Faturada",
  revenue_captured: "Receita Total Captada",
  revenue: "Receita Total Faturada",
  shipping_cost: "Frete",
  discount_amount: "Descontos",
};

export function ImportPreview({
  result,
  onImport,
  onCancel,
  onDownloadTemplate,
  isImporting,
}: ImportPreviewProps) {
  const { rows, errors } = result;
  const hasErrors = errors.length > 0;
  const validRows = rows.length;
  const previewRows = rows.slice(0, 10);

  // Get columns that have data
  const columnsWithData = Object.keys(FIELD_LABELS).filter((key) =>
    rows.some((row) => {
      const value = row[key as keyof typeof row];
      return value !== undefined && value !== 0;
    })
  );

  const formatValue = (value: unknown, field: string): string => {
    if (value === undefined || value === null) return "-";
    if (field === "date") return String(value);
    if (typeof value === "number") {
      if (field.includes("orders")) return value.toLocaleString("pt-BR");
      return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return String(value);
  };

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="flex flex-wrap items-center gap-3">
        <Badge variant="outline" className="text-sm py-1 px-3">
          <CheckCircle2 className="h-4 w-4 mr-1.5 text-green-500" />
          {validRows} registros válidos
        </Badge>
        {hasErrors && (
          <Badge variant="destructive" className="text-sm py-1 px-3">
            <AlertCircle className="h-4 w-4 mr-1.5" />
            {errors.length} erros
          </Badge>
        )}
        <Button variant="ghost" size="sm" onClick={onDownloadTemplate} className="ml-auto">
          <Download className="h-4 w-4 mr-1.5" />
          Baixar Template
        </Button>
      </div>

      {/* Errors Alert */}
      {hasErrors && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <p className="font-medium mb-1">Erros encontrados:</p>
            <ul className="list-disc list-inside text-sm space-y-0.5">
              {errors.slice(0, 5).map((error, i) => (
                <li key={i}>
                  Linha {error.row}: {error.message} ({error.field})
                </li>
              ))}
              {errors.length > 5 && (
                <li>... e mais {errors.length - 5} erros</li>
              )}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Preview Table */}
      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-base">
            Preview dos Dados {rows.length > 10 && `(mostrando 10 de ${rows.length})`}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="w-full">
            <Table>
              <TableHeader>
                <TableRow>
                  {columnsWithData.map((col) => (
                    <TableHead key={col} className="whitespace-nowrap">
                      {FIELD_LABELS[col] || col}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {previewRows.map((row, index) => (
                  <TableRow key={index}>
                    {columnsWithData.map((col) => (
                      <TableCell key={col} className="whitespace-nowrap">
                        {formatValue(row[col as keyof typeof row], col)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Button variant="outline" onClick={onCancel} disabled={isImporting}>
          Cancelar
        </Button>
        <Button onClick={onImport} disabled={validRows === 0 || isImporting}>
          {isImporting ? "Importando..." : `Importar ${validRows} Registros`}
        </Button>
      </div>
    </div>
  );
}
