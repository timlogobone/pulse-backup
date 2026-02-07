import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { useMemo } from "react";

export interface StateMarginData {
  state: string;
  revenue: number;
  orders: number;
  estimatedSpend: number;
  margin: number;
  marginPct: number;
  sessions: number;
  convRate: number;
}

export interface AdsMarginByStateResult {
  data: StateMarginData[];
  totals: {
    totalRevenue: number;
    totalOrders: number;
    totalSpend: number;
    avgMargin: number;
  };
  isLoading: boolean;
  isError: boolean;
}

// Brazilian state names to UF code mapping
const STATE_NAME_TO_UF: Record<string, string> = {
  "acre": "AC",
  "alagoas": "AL",
  "amapa": "AP", "amapá": "AP",
  "amazonas": "AM",
  "bahia": "BA",
  "ceara": "CE", "ceará": "CE",
  "distrito federal": "DF",
  "espirito santo": "ES", "espírito santo": "ES",
  "goias": "GO", "goiás": "GO",
  "maranhao": "MA", "maranhão": "MA",
  "mato grosso": "MT",
  "mato grosso do sul": "MS",
  "minas gerais": "MG",
  "para": "PA", "pará": "PA",
  "paraiba": "PB", "paraíba": "PB",
  "parana": "PR", "paraná": "PR",
  "pernambuco": "PE",
  "piaui": "PI", "piauí": "PI",
  "rio de janeiro": "RJ",
  "rio grande do norte": "RN",
  "rio grande do sul": "RS",
  "rondonia": "RO", "rondônia": "RO",
  "roraima": "RR",
  "santa catarina": "SC",
  "sao paulo": "SP", "são paulo": "SP",
  "sergipe": "SE",
  "tocantins": "TO",
};

function normalizeState(state: string | null): string | null {
  if (!state) return null;
  const normalized = state.trim().toLowerCase();
  
  // If it's already a 2-letter UF code
  if (normalized.length === 2) {
    return normalized.toUpperCase();
  }
  
  // Try to match full state name
  return STATE_NAME_TO_UF[normalized] || null;
}

export function useAdsMarginByState(days: number = 90): AdsMarginByStateResult {
  const { currentAccount } = useApp();

  // Fetch orders with state data
  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    queryKey: ["orders-by-state", currentAccount?.id, days],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const { data, error } = await supabase
        .from("ecommerce_orders")
        .select("total, is_paid, raw_data")
        .eq("account_id", currentAccount.id)
        .gte("order_date", startDate.toISOString().split("T")[0])
        .lte("order_date", endDate.toISOString().split("T")[0])
        .eq("is_paid", true);

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
    staleTime: 10 * 60 * 1000,
  });

  // Fetch KPI data for total spend and sessions by region
  const { data: kpiData, isLoading: kpiLoading } = useQuery({
    queryKey: ["kpi-daily-for-margin", currentAccount?.id, days],
    queryFn: async () => {
      if (!currentAccount?.id) return null;

      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const { data, error } = await supabase
        .from("kpi_daily")
        .select("spend, spend_facebook, spend_google, spend_tiktok")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate.toISOString().split("T")[0])
        .lte("date", endDate.toISOString().split("T")[0]);

      if (error) throw error;
      
      const totalSpend = (data || []).reduce((acc, row) => 
        acc + (row.spend || 0), 0);
      
      return { totalSpend };
    },
    enabled: !!currentAccount?.id,
    staleTime: 10 * 60 * 1000,
  });

  // Fetch regional data
  const { data: regionalData, isLoading: regionalLoading } = useQuery({
    queryKey: ["kpi-regional-for-margin", currentAccount?.id, days],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const { data, error } = await supabase
        .from("kpi_daily_by_region")
        .select("region, sessions")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate.toISOString().split("T")[0])
        .lte("date", endDate.toISOString().split("T")[0]);

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
    staleTime: 10 * 60 * 1000,
  });

  const stateData = useMemo<StateMarginData[]>(() => {
    if (!ordersData || !kpiData) return [];

    // Aggregate orders by state
    const stateMap = new Map<string, { revenue: number; orders: number }>();
    
    for (const order of ordersData) {
      // Extract state from raw_data
      const rawData = order.raw_data as Record<string, any> | null;
      let state: string | null = null;
      
      if (rawData?.customer?.address?.state) {
        state = normalizeState(rawData.customer.address.state);
      } else if (rawData?.shipping?.address?.state) {
        state = normalizeState(rawData.shipping.address.state);
      } else if (rawData?.state) {
        state = normalizeState(rawData.state);
      }
      
      if (!state) continue;
      
      const current = stateMap.get(state) || { revenue: 0, orders: 0 };
      current.revenue += order.total || 0;
      current.orders += 1;
      stateMap.set(state, current);
    }

    // Aggregate sessions by state
    const sessionsByState = new Map<string, number>();
    let totalSessions = 0;
    
    for (const row of regionalData || []) {
      const state = normalizeState(row.region);
      if (!state) continue;
      
      const sessions = row.sessions || 0;
      sessionsByState.set(state, (sessionsByState.get(state) || 0) + sessions);
      totalSessions += sessions;
    }

    // Calculate total revenue for proportional spend allocation
    const totalRevenue = Array.from(stateMap.values()).reduce((acc, v) => acc + v.revenue, 0);
    const totalSpend = kpiData.totalSpend || 0;

    // Build state data with estimated spend proportional to revenue
    const result: StateMarginData[] = [];
    
    for (const [state, data] of stateMap.entries()) {
      // Estimate spend proportional to revenue contribution
      const revenueShare = totalRevenue > 0 ? data.revenue / totalRevenue : 0;
      const estimatedSpend = totalSpend * revenueShare;
      
      const margin = data.revenue - estimatedSpend;
      const marginPct = data.revenue > 0 ? (margin / data.revenue) * 100 : 0;
      
      const sessions = sessionsByState.get(state) || 0;
      const convRate = sessions > 0 ? (data.orders / sessions) * 100 : 0;
      
      result.push({
        state,
        revenue: data.revenue,
        orders: data.orders,
        estimatedSpend,
        margin,
        marginPct,
        sessions,
        convRate,
      });
    }

    // Sort by revenue descending
    return result.sort((a, b) => b.revenue - a.revenue);
  }, [ordersData, kpiData, regionalData]);

  const totals = useMemo(() => {
    const totalRevenue = stateData.reduce((acc, s) => acc + s.revenue, 0);
    const totalOrders = stateData.reduce((acc, s) => acc + s.orders, 0);
    const totalSpend = stateData.reduce((acc, s) => acc + s.estimatedSpend, 0);
    const avgMargin = totalRevenue > 0 ? ((totalRevenue - totalSpend) / totalRevenue) * 100 : 0;
    
    return { totalRevenue, totalOrders, totalSpend, avgMargin };
  }, [stateData]);

  return {
    data: stateData,
    totals,
    isLoading: ordersLoading || kpiLoading || regionalLoading,
    isError: false,
  };
}
