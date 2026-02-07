import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { useMemo } from "react";

export interface CorrelationPair {
  id: string;
  label: string;
  xMetric: string;
  yMetric: string;
  xLabel: string;
  yLabel: string;
  category: "investimento" | "conversao" | "operacional";
}

export interface DataPoint {
  date: string;
  x: number;
  y: number;
}

export interface CorrelationResult {
  pair: CorrelationPair;
  data: DataPoint[];
  correlation: number;
  interpretation: string;
  strength: "weak" | "moderate" | "strong";
  direction: "positive" | "negative" | "none";
}

// Pearson correlation coefficient calculation
function calculatePearsonCorrelation(data: DataPoint[]): number {
  if (data.length < 3) return 0;
  
  const n = data.length;
  const sumX = data.reduce((acc, p) => acc + p.x, 0);
  const sumY = data.reduce((acc, p) => acc + p.y, 0);
  const sumXY = data.reduce((acc, p) => acc + p.x * p.y, 0);
  const sumX2 = data.reduce((acc, p) => acc + p.x * p.x, 0);
  const sumY2 = data.reduce((acc, p) => acc + p.y * p.y, 0);
  
  const numerator = n * sumXY - sumX * sumY;
  const denominator = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
  
  if (denominator === 0) return 0;
  
  return numerator / denominator;
}

function getCorrelationStrength(r: number): "weak" | "moderate" | "strong" {
  const absR = Math.abs(r);
  if (absR >= 0.7) return "strong";
  if (absR >= 0.4) return "moderate";
  return "weak";
}

function getCorrelationDirection(r: number): "positive" | "negative" | "none" {
  if (r > 0.1) return "positive";
  if (r < -0.1) return "negative";
  return "none";
}

function getInterpretation(pair: CorrelationPair, r: number): string {
  const strength = getCorrelationStrength(r);
  const direction = getCorrelationDirection(r);
  
  if (strength === "weak") {
    return `Não há correlação significativa entre ${pair.xLabel.toLowerCase()} e ${pair.yLabel.toLowerCase()}.`;
  }
  
  const directionText = direction === "positive" 
    ? "aumenta" 
    : "diminui";
  
  const strengthText = strength === "strong" 
    ? "forte" 
    : "moderada";
  
  return `Correlação ${strengthText}: quando ${pair.xLabel.toLowerCase()} aumenta, ${pair.yLabel.toLowerCase()} tende a ${directionText}.`;
}

export const CORRELATION_PAIRS: CorrelationPair[] = [
  {
    id: "spend-revenue",
    label: "Investimento × Receita",
    xMetric: "spend",
    yMetric: "revenue",
    xLabel: "Investimento (R$)",
    yLabel: "Receita (R$)",
    category: "investimento",
  },
  {
    id: "sessions-orders",
    label: "Sessões × Pedidos",
    xMetric: "sessions",
    yMetric: "orders_captured",
    xLabel: "Sessões",
    yLabel: "Pedidos",
    category: "conversao",
  },
  {
    id: "sessions-revenue",
    label: "Sessões × Receita",
    xMetric: "sessions",
    yMetric: "revenue",
    xLabel: "Sessões",
    yLabel: "Receita (R$)",
    category: "conversao",
  },
  {
    id: "spend-sessions",
    label: "Investimento × Sessões",
    xMetric: "spend",
    yMetric: "sessions",
    xLabel: "Investimento (R$)",
    yLabel: "Sessões",
    category: "investimento",
  },
  {
    id: "ticket-orders",
    label: "Ticket Médio × Pedidos",
    xMetric: "ticket",
    yMetric: "orders_captured",
    xLabel: "Ticket Médio (R$)",
    yLabel: "Pedidos",
    category: "operacional",
  },
  {
    id: "shipping-orders",
    label: "Frete Médio × Pedidos",
    xMetric: "shipping_cost",
    yMetric: "orders_captured",
    xLabel: "Frete Médio (R$)",
    yLabel: "Pedidos",
    category: "operacional",
  },
];

export function useCorrelationAnalysis(days: number = 90) {
  const { currentAccount } = useApp();

  const { data: kpiData, isLoading } = useQuery({
    queryKey: ["correlation-kpi-data", currentAccount?.id, days],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const { data, error } = await supabase
        .from("kpi_daily")
        .select("date, spend, revenue, sessions, orders_captured, ticket, shipping_cost")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate.toISOString().split("T")[0])
        .lte("date", endDate.toISOString().split("T")[0])
        .order("date", { ascending: true });

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
    staleTime: 10 * 60 * 1000,
  });

  const correlationResults = useMemo<CorrelationResult[]>(() => {
    if (!kpiData || kpiData.length < 7) return [];

    return CORRELATION_PAIRS.map((pair) => {
      const dataPoints: DataPoint[] = kpiData
        .filter((row) => {
          const xVal = row[pair.xMetric as keyof typeof row];
          const yVal = row[pair.yMetric as keyof typeof row];
          return xVal != null && yVal != null && xVal !== 0;
        })
        .map((row) => ({
          date: row.date,
          x: Number(row[pair.xMetric as keyof typeof row]) || 0,
          y: Number(row[pair.yMetric as keyof typeof row]) || 0,
        }));

      const correlation = calculatePearsonCorrelation(dataPoints);
      const strength = getCorrelationStrength(correlation);
      const direction = getCorrelationDirection(correlation);
      const interpretation = getInterpretation(pair, correlation);

      return {
        pair,
        data: dataPoints,
        correlation,
        interpretation,
        strength,
        direction,
      };
    });
  }, [kpiData]);

  // Sort by absolute correlation strength
  const sortedResults = useMemo(() => {
    return [...correlationResults].sort(
      (a, b) => Math.abs(b.correlation) - Math.abs(a.correlation)
    );
  }, [correlationResults]);

  return {
    results: sortedResults,
    isLoading,
    hasData: kpiData && kpiData.length >= 7,
    dataPoints: kpiData?.length || 0,
  };
}
