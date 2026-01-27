import { useState, useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface KpiDailyImportRow {
  date: string;
  orders_captured?: number;
  orders_paid?: number;
  revenue_products_captured?: number;
  revenue_products?: number;
  revenue_captured?: number;
  revenue?: number;
  shipping_cost?: number;
  discount_amount?: number;
}

export interface ValidationError {
  row: number;
  field: string;
  message: string;
}

export interface ParseResult {
  rows: KpiDailyImportRow[];
  errors: ValidationError[];
  headers: string[];
}

const EXPECTED_HEADERS = [
  "date",
  "orders_captured",
  "orders_paid",
  "revenue_products_captured",
  "revenue_products",
  "revenue_captured",
  "revenue",
  "shipping_cost",
  "discount_amount",
];

const REQUIRED_HEADERS = ["date"];

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if ((char === "," || char === ";") && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

function parseNumber(value: string): number | undefined {
  if (!value || value.trim() === "") return undefined;
  
  const trimmed = value.trim();
  
  // Detect format based on separators
  const hasComma = trimmed.includes(",");
  const hasPeriod = trimmed.includes(".");
  
  let normalized: string;
  
  if (hasComma && hasPeriod) {
    // Both separators: determine which is decimal
    const lastComma = trimmed.lastIndexOf(",");
    const lastPeriod = trimmed.lastIndexOf(".");
    
    if (lastComma > lastPeriod) {
      // BR format: 1.234,56 -> comma is decimal
      normalized = trimmed.replace(/\./g, "").replace(",", ".");
    } else {
      // US format: 1,234.56 -> period is decimal
      normalized = trimmed.replace(/,/g, "");
    }
  } else if (hasComma) {
    // Only comma: assume BR decimal (123,45)
    normalized = trimmed.replace(",", ".");
  } else {
    // Only period or no separator: US format or integer (123.45 or 123)
    normalized = trimmed;
  }
  
  const num = parseFloat(normalized);
  return isNaN(num) ? undefined : num;
}

function parseDate(value: string): string | null {
  if (!value || value.trim() === "") return null;
  
  // Try YYYY-MM-DD format
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  
  // Try DD/MM/YYYY format
  const brMatch = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (brMatch) {
    return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  }
  
  // Try MM/DD/YYYY format
  const usMatch = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (usMatch) {
    // Assume BR format for now
    return `${usMatch[3]}-${usMatch[2]}-${usMatch[1]}`;
  }
  
  return null;
}

export function useImportKpi(accountId: string) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [parsing, setParsing] = useState(false);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);

  const parseCSV = useCallback(async (file: File): Promise<ParseResult> => {
    setParsing(true);
    
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const text = e.target?.result as string;
          const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
          
          if (lines.length < 2) {
            throw new Error("Arquivo deve ter pelo menos 2 linhas (cabeçalho + dados)");
          }
          
          // Parse headers
          const rawHeaders = parseCSVLine(lines[0]);
          const headers = rawHeaders.map(normalizeHeader);
          
          // Validate required headers
          const missingHeaders = REQUIRED_HEADERS.filter(
            (h) => !headers.includes(h) && !headers.includes(normalizeHeader(h))
          );
          
          if (missingHeaders.length > 0) {
            throw new Error(`Colunas obrigatórias faltando: ${missingHeaders.join(", ")}`);
          }
          
          // Map headers to expected fields
          const headerMap: Record<number, string> = {};
          headers.forEach((header, index) => {
            const matchedHeader = EXPECTED_HEADERS.find(
              (expected) => 
                expected === header || 
                normalizeHeader(expected) === header
            );
            if (matchedHeader) {
              headerMap[index] = matchedHeader;
            }
          });
          
          const rows: KpiDailyImportRow[] = [];
          const errors: ValidationError[] = [];
          
          // Parse data rows
          for (let i = 1; i < lines.length; i++) {
            const values = parseCSVLine(lines[i]);
            const row: Record<string, unknown> = {};
            
            Object.entries(headerMap).forEach(([indexStr, field]) => {
              const index = parseInt(indexStr);
              const value = values[index] || "";
              
              if (field === "date") {
                row[field] = parseDate(value);
              } else {
                row[field] = parseNumber(value);
              }
            });
            
            // Validate date
            if (!row.date) {
              errors.push({
                row: i + 1,
                field: "date",
                message: "Data inválida ou ausente",
              });
              continue;
            }
            
            // Check if date is in the future
            const rowDate = new Date(row.date as string);
            if (rowDate > new Date()) {
              errors.push({
                row: i + 1,
                field: "date",
                message: "Data não pode ser no futuro",
              });
              continue;
            }
            
            rows.push({
              date: row.date as string,
              orders_captured: row.orders_captured as number | undefined,
              orders_paid: row.orders_paid as number | undefined,
              revenue_products_captured: row.revenue_products_captured as number | undefined,
              revenue_products: row.revenue_products as number | undefined,
              revenue_captured: row.revenue_captured as number | undefined,
              revenue: row.revenue as number | undefined,
              shipping_cost: row.shipping_cost as number | undefined,
              discount_amount: row.discount_amount as number | undefined,
            });
          }
          
          const result: ParseResult = { rows, errors, headers: rawHeaders };
          setParseResult(result);
          setParsing(false);
          resolve(result);
        } catch (error) {
          setParsing(false);
          reject(error);
        }
      };
      
      reader.onerror = () => {
        setParsing(false);
        reject(new Error("Erro ao ler arquivo"));
      };
      
      reader.readAsText(file);
    });
  }, []);

  const importMutation = useMutation({
    mutationFn: async (rows: KpiDailyImportRow[]) => {
      if (!accountId) throw new Error("Account ID não definido");
      if (rows.length === 0) throw new Error("Nenhum registro para importar");
      
      // Process in batches of 100
      const batchSize = 100;
      let totalImported = 0;
      
      for (let i = 0; i < rows.length; i += batchSize) {
        const batch = rows.slice(i, i + batchSize);
        
        const records = batch.map((row) => ({
          account_id: accountId,
          date: row.date,
          orders_captured: row.orders_captured ?? 0,
          orders_paid: row.orders_paid ?? 0,
          revenue_products_captured: row.revenue_products_captured ?? 0,
          revenue_products: row.revenue_products ?? 0,
          revenue_captured: row.revenue_captured ?? row.revenue_products_captured ?? 0,
          revenue: row.revenue ?? row.revenue_products ?? 0,
          shipping_cost: row.shipping_cost ?? 0,
          discount_amount: row.discount_amount ?? 0,
        }));
        
        const { error } = await supabase
          .from("kpi_daily")
          .upsert(records, { 
            onConflict: "account_id,date",
            ignoreDuplicates: false 
          });
        
        if (error) throw error;
        totalImported += batch.length;
      }
      
      return totalImported;
    },
    onSuccess: (count) => {
      toast({
        title: "Importação concluída",
        description: `${count} registros importados com sucesso.`,
      });
      queryClient.invalidateQueries({ queryKey: ["kpi-daily"] });
      queryClient.invalidateQueries({ queryKey: ["monthly-kpi"] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      setParseResult(null);
    },
    onError: (error) => {
      toast({
        title: "Erro na importação",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const reset = useCallback(() => {
    setParseResult(null);
  }, []);

  const generateTemplate = useCallback(() => {
    const headers = [
      "date",
      "orders_captured",
      "orders_paid",
      "revenue_products_captured",
      "revenue_products",
    ];
    const exampleRows = [
      "2025-01-15,45,38,12500.50,10800.00",
      "2025-01-16,52,44,14200.00,12100.00",
      "2025-01-17,48,41,13100.00,11200.00",
    ];
    
    const content = [headers.join(","), ...exampleRows].join("\n");
    const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "template_importacao_kpi.csv";
    link.click();
    URL.revokeObjectURL(url);
  }, []);

  return {
    parsing,
    parseResult,
    parseCSV,
    importMutation,
    reset,
    generateTemplate,
  };
}
