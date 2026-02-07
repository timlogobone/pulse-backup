import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { useMemo } from "react";

export type BrazilianRegion = "norte" | "nordeste" | "centro-oeste" | "sudeste" | "sul";

export interface RegionalPerformanceData {
  state: string;
  stateName: string;
  region: BrazilianRegion;
  revenue: number;
  orders: number;
  // Spend by platform
  spendMeta: number;
  spendGoogle: number;
  spendTiktok: number;
  estimatedSpend: number;
  roas: number;
  marginPct: number;
  marginValue: number;
  newCustomers: number;
  cac: number;
  cpa: number;
  avgTicket: number;
  sessions: number;
  conversionRate: number;
}

export interface RegionalPerformanceTotals {
  totalRevenue: number;
  totalOrders: number;
  totalSpend: number;
  totalSpendMeta: number;
  totalSpendGoogle: number;
  totalSpendTiktok: number;
  avgRoas: number;
  avgMargin: number;
  totalNewCustomers: number;
  avgCac: number;
  avgCpa: number;
  avgTicket: number;
  totalSessions: number;
  avgConversionRate: number;
}

export interface RegionalPerformanceComparison {
  current: RegionalPerformanceTotals;
  previous: RegionalPerformanceTotals;
}

export interface UseRegionalAdsPerformanceResult {
  data: RegionalPerformanceData[];
  totals: RegionalPerformanceTotals;
  comparison: RegionalPerformanceComparison | null;
  nationalAverages: {
    avgCac: number;
    avgCpa: number;
    avgRoas: number;
    avgMargin: number;
    avgTicket: number;
    avgConversionRate: number;
  };
  isLoading: boolean;
  isError: boolean;
}

// Brazilian regions mapping
export const BRAZILIAN_REGIONS: Record<BrazilianRegion, string[]> = {
  norte: ["AC", "AM", "AP", "PA", "RO", "RR", "TO"],
  nordeste: ["AL", "BA", "CE", "MA", "PB", "PE", "PI", "RN", "SE"],
  "centro-oeste": ["DF", "GO", "MT", "MS"],
  sudeste: ["ES", "MG", "RJ", "SP"],
  sul: ["PR", "RS", "SC"],
};

// State full names
export const STATE_NAMES: Record<string, string> = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",
  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
};

export const REGION_NAMES: Record<BrazilianRegion, string> = {
  norte: "Norte",
  nordeste: "Nordeste",
  "centro-oeste": "Centro-Oeste",
  sudeste: "Sudeste",
  sul: "Sul",
};

// State name to UF mapping for normalization (Portuguese)
const STATE_NAME_TO_UF: Record<string, string> = {
  acre: "AC",
  alagoas: "AL",
  amapa: "AP", amapá: "AP",
  amazonas: "AM",
  bahia: "BA",
  ceara: "CE", ceará: "CE",
  "distrito federal": "DF",
  "espirito santo": "ES", "espírito santo": "ES",
  goias: "GO", goiás: "GO",
  maranhao: "MA", maranhão: "MA",
  "mato grosso": "MT",
  "mato grosso do sul": "MS",
  "minas gerais": "MG",
  para: "PA", pará: "PA",
  paraiba: "PB", paraíba: "PB",
  parana: "PR", paraná: "PR",
  pernambuco: "PE",
  piaui: "PI", piauí: "PI",
  "rio de janeiro": "RJ",
  "rio grande do norte": "RN",
  "rio grande do sul": "RS",
  rondonia: "RO", rondônia: "RO",
  roraima: "RR",
  "santa catarina": "SC",
  "sao paulo": "SP", "são paulo": "SP",
  sergipe: "SE",
  tocantins: "TO",
};

// GA4 region names to UF mapping (English - from kpi_daily_by_region)
const GA4_REGION_TO_UF: Record<string, string> = {
  "state of acre": "AC",
  "state of alagoas": "AL",
  "state of amapa": "AP",
  "state of amazonas": "AM",
  "state of bahia": "BA",
  "state of ceara": "CE",
  "federal district": "DF",
  "state of espirito santo": "ES",
  "state of goias": "GO",
  "state of maranhao": "MA",
  "state of mato grosso": "MT",
  "state of mato grosso do sul": "MS",
  "state of minas gerais": "MG",
  "state of para": "PA",
  "state of paraiba": "PB",
  "state of parana": "PR",
  "state of pernambuco": "PE",
  "state of piaui": "PI",
  "state of rio de janeiro": "RJ",
  "state of rio grande do norte": "RN",
  "state of rio grande do sul": "RS",
  "state of rondonia": "RO",
  "state of roraima": "RR",
  "state of santa catarina": "SC",
  "state of sao paulo": "SP",
  "state of sergipe": "SE",
  "state of tocantins": "TO",
};

function normalizeState(state: string | null): string | null {
  if (!state) return null;
  const normalized = state.trim().toLowerCase();
  
  // Already a 2-char UF code
  if (normalized.length === 2) {
    const upper = normalized.toUpperCase();
    return STATE_NAMES[upper] ? upper : null;
  }
  
  // Portuguese state names
  if (STATE_NAME_TO_UF[normalized]) {
    return STATE_NAME_TO_UF[normalized];
  }
  
  // GA4 English region names (e.g., "State of Sao Paulo")
  if (GA4_REGION_TO_UF[normalized]) {
    return GA4_REGION_TO_UF[normalized];
  }
  
  return null;
}

function getStateRegion(state: string): BrazilianRegion {
  for (const [region, states] of Object.entries(BRAZILIAN_REGIONS)) {
    if (states.includes(state)) {
      return region as BrazilianRegion;
    }
  }
  return "sudeste"; // default fallback
}

export interface UseRegionalAdsPerformanceParams {
  days?: number;
  regionFilter?: BrazilianRegion | "all";
  startDate?: Date;
  endDate?: Date;
}

export function useRegionalAdsPerformance(
  params: UseRegionalAdsPerformanceParams = {}
): UseRegionalAdsPerformanceResult {
  const { currentAccount } = useApp();
  const { days = 30, regionFilter = "all", startDate: customStartDate, endDate: customEndDate } = params;

  // Calculate date range
  const endDate = customEndDate || new Date();
  const startDate = customStartDate || (() => {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d;
  })();
  
  // Calculate previous period for comparison
  const daysDiff = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  const previousEndDate = new Date(startDate);
  previousEndDate.setDate(previousEndDate.getDate() - 1);
  const previousStartDate = new Date(previousEndDate);
  previousStartDate.setDate(previousStartDate.getDate() - daysDiff);

  // Fetch orders with state data (current period)
  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    queryKey: ["regional-orders", currentAccount?.id, startDate.toISOString(), endDate.toISOString()],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("ecommerce_orders")
        .select("total, is_paid, raw_data, customer_email")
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

  // Fetch orders (previous period for comparison)
  const { data: previousOrdersData, isLoading: previousOrdersLoading } = useQuery({
    queryKey: ["regional-orders-previous", currentAccount?.id, previousStartDate.toISOString(), previousEndDate.toISOString()],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("ecommerce_orders")
        .select("total, is_paid, raw_data, customer_email")
        .eq("account_id", currentAccount.id)
        .gte("order_date", previousStartDate.toISOString().split("T")[0])
        .lte("order_date", previousEndDate.toISOString().split("T")[0])
        .eq("is_paid", true);

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
    staleTime: 10 * 60 * 1000,
  });

  // Fetch new customers (first_order_date in period)
  const { data: newCustomersData, isLoading: newCustomersLoading } = useQuery({
    queryKey: ["regional-new-customers", currentAccount?.id, startDate.toISOString(), endDate.toISOString()],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("customer_rfv_summary")
        .select("customer_email, state, first_order_date")
        .eq("account_id", currentAccount.id)
        .gte("first_order_date", startDate.toISOString())
        .lte("first_order_date", endDate.toISOString());

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
    staleTime: 10 * 60 * 1000,
  });

  // Fetch KPI data for total spend by platform
  const { data: kpiData, isLoading: kpiLoading } = useQuery({
    queryKey: ["regional-kpi-platform", currentAccount?.id, startDate.toISOString(), endDate.toISOString()],
    queryFn: async () => {
      if (!currentAccount?.id) return null;

      const { data, error } = await supabase
        .from("kpi_daily")
        .select("spend, spend_facebook, spend_google, spend_tiktok")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate.toISOString().split("T")[0])
        .lte("date", endDate.toISOString().split("T")[0]);

      if (error) throw error;
      
      const totalSpend = (data || []).reduce((acc, row) => acc + (row.spend || 0), 0);
      const totalSpendMeta = (data || []).reduce((acc, row) => acc + (row.spend_facebook || 0), 0);
      const totalSpendGoogle = (data || []).reduce((acc, row) => acc + (row.spend_google || 0), 0);
      const totalSpendTiktok = (data || []).reduce((acc, row) => acc + (row.spend_tiktok || 0), 0);
      
      return { totalSpend, totalSpendMeta, totalSpendGoogle, totalSpendTiktok };
    },
    enabled: !!currentAccount?.id,
    staleTime: 10 * 60 * 1000,
  });

  // Fetch previous period KPI data
  const { data: previousKpiData, isLoading: previousKpiLoading } = useQuery({
    queryKey: ["regional-kpi-previous", currentAccount?.id, previousStartDate.toISOString(), previousEndDate.toISOString()],
    queryFn: async () => {
      if (!currentAccount?.id) return null;

      const { data, error } = await supabase
        .from("kpi_daily")
        .select("spend, spend_facebook, spend_google, spend_tiktok")
        .eq("account_id", currentAccount.id)
        .gte("date", previousStartDate.toISOString().split("T")[0])
        .lte("date", previousEndDate.toISOString().split("T")[0]);

      if (error) throw error;
      
      const totalSpend = (data || []).reduce((acc, row) => acc + (row.spend || 0), 0);
      const totalSpendMeta = (data || []).reduce((acc, row) => acc + (row.spend_facebook || 0), 0);
      const totalSpendGoogle = (data || []).reduce((acc, row) => acc + (row.spend_google || 0), 0);
      const totalSpendTiktok = (data || []).reduce((acc, row) => acc + (row.spend_tiktok || 0), 0);
      
      return { totalSpend, totalSpendMeta, totalSpendGoogle, totalSpendTiktok };
    },
    enabled: !!currentAccount?.id,
    staleTime: 10 * 60 * 1000,
  });

  // Fetch regional session data
  const { data: regionalData, isLoading: regionalLoading } = useQuery({
    queryKey: ["regional-sessions", currentAccount?.id, startDate.toISOString(), endDate.toISOString()],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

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

  const { stateData, totals, nationalAverages, comparison } = useMemo(() => {
    if (!ordersData || !kpiData) {
      return {
        stateData: [] as RegionalPerformanceData[],
        totals: {
          totalRevenue: 0,
          totalOrders: 0,
          totalSpend: 0,
          totalSpendMeta: 0,
          totalSpendGoogle: 0,
          totalSpendTiktok: 0,
          avgRoas: 0,
          avgMargin: 0,
          totalNewCustomers: 0,
          avgCac: 0,
          avgCpa: 0,
          avgTicket: 0,
          totalSessions: 0,
          avgConversionRate: 0,
        },
        nationalAverages: {
          avgCac: 0,
          avgCpa: 0,
          avgRoas: 0,
          avgMargin: 0,
          avgTicket: 0,
          avgConversionRate: 0,
        },
        comparison: null,
      };
    }

    // Aggregate orders by state + build email->state map for new customers fallback
    const stateMap = new Map<string, { revenue: number; orders: number }>();
    const emailToState = new Map<string, string>();
    
    for (const order of ordersData) {
      const rawData = order.raw_data as Record<string, any> | null;
      let state: string | null = null;
      
      // Wbuy structure: cliente.uf
      if (rawData?.cliente?.uf) {
        state = normalizeState(rawData.cliente.uf);
      }
      // Fallback: other possible structures
      else if (rawData?.customer?.address?.state) {
        state = normalizeState(rawData.customer.address.state);
      } else if (rawData?.shipping?.address?.state) {
        state = normalizeState(rawData.shipping.address.state);
      } else if (rawData?.state) {
        state = normalizeState(rawData.state);
      }
      
      if (!state) continue;
      
      // Build email->state map (first order wins)
      const email = order.customer_email;
      if (email && !emailToState.has(email)) {
        emailToState.set(email, state);
      }
      
      const current = stateMap.get(state) || { revenue: 0, orders: 0 };
      current.revenue += order.total || 0;
      current.orders += 1;
      stateMap.set(state, current);
    }

    // Aggregate new customers by state (with fallback to email->state map)
    const newCustomersByState = new Map<string, number>();
    for (const customer of newCustomersData || []) {
      // Try customer_rfv_summary.state first
      let state = normalizeState(customer.state);
      
      // Fallback: lookup via email->state map from orders
      if (!state && customer.customer_email) {
        state = emailToState.get(customer.customer_email) || null;
      }
      
      if (!state) continue;
      newCustomersByState.set(state, (newCustomersByState.get(state) || 0) + 1);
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

    // Calculate totals
    const totalRevenue = Array.from(stateMap.values()).reduce((acc, v) => acc + v.revenue, 0);
    const totalSpend = kpiData.totalSpend || 0;
    const totalSpendMeta = kpiData.totalSpendMeta || 0;
    const totalSpendGoogle = kpiData.totalSpendGoogle || 0;
    const totalSpendTiktok = kpiData.totalSpendTiktok || 0;

    // Build state data
    const result: RegionalPerformanceData[] = [];
    
    for (const [state, data] of stateMap.entries()) {
      const region = getStateRegion(state);
      
      // Apply region filter
      if (regionFilter !== "all" && region !== regionFilter) continue;
      
      // Estimate spend proportional to revenue contribution
      const revenueShare = totalRevenue > 0 ? data.revenue / totalRevenue : 0;
      const estimatedSpend = totalSpend * revenueShare;
      const spendMeta = totalSpendMeta * revenueShare;
      const spendGoogle = totalSpendGoogle * revenueShare;
      const spendTiktok = totalSpendTiktok * revenueShare;
      
      const marginValue = data.revenue - estimatedSpend;
      const marginPct = data.revenue > 0 ? (marginValue / data.revenue) * 100 : 0;
      const roas = estimatedSpend > 0 ? data.revenue / estimatedSpend : 0;
      
      const sessions = sessionsByState.get(state) || 0;
      const conversionRate = sessions > 0 ? (data.orders / sessions) * 100 : 0;
      
      const newCustomers = newCustomersByState.get(state) || 0;
      const cac = newCustomers > 0 ? estimatedSpend / newCustomers : 0;
      const cpa = data.orders > 0 ? estimatedSpend / data.orders : 0;
      const avgTicket = data.orders > 0 ? data.revenue / data.orders : 0;
      
      result.push({
        state,
        stateName: STATE_NAMES[state] || state,
        region,
        revenue: data.revenue,
        orders: data.orders,
        spendMeta,
        spendGoogle,
        spendTiktok,
        estimatedSpend,
        roas,
        marginPct,
        marginValue,
        newCustomers,
        cac,
        cpa,
        avgTicket,
        sessions,
        conversionRate,
      });
    }

    // Sort by revenue descending
    result.sort((a, b) => b.revenue - a.revenue);

    // Calculate totals
    const filteredTotalOrders = result.reduce((acc, s) => acc + s.orders, 0);
    const totalNewCustomers = result.reduce((acc, s) => acc + s.newCustomers, 0);
    const filteredTotalSpend = result.reduce((acc, s) => acc + s.estimatedSpend, 0);
    const filteredTotalSpendMeta = result.reduce((acc, s) => acc + s.spendMeta, 0);
    const filteredTotalSpendGoogle = result.reduce((acc, s) => acc + s.spendGoogle, 0);
    const filteredTotalSpendTiktok = result.reduce((acc, s) => acc + s.spendTiktok, 0);
    const filteredTotalRevenue = result.reduce((acc, s) => acc + s.revenue, 0);
    const filteredTotalSessions = result.reduce((acc, s) => acc + s.sessions, 0);

    const calculatedTotals: RegionalPerformanceTotals = {
      totalRevenue: filteredTotalRevenue,
      totalOrders: filteredTotalOrders,
      totalSpend: filteredTotalSpend,
      totalSpendMeta: filteredTotalSpendMeta,
      totalSpendGoogle: filteredTotalSpendGoogle,
      totalSpendTiktok: filteredTotalSpendTiktok,
      avgRoas: filteredTotalSpend > 0 ? filteredTotalRevenue / filteredTotalSpend : 0,
      avgMargin: filteredTotalRevenue > 0 ? ((filteredTotalRevenue - filteredTotalSpend) / filteredTotalRevenue) * 100 : 0,
      totalNewCustomers,
      avgCac: totalNewCustomers > 0 ? filteredTotalSpend / totalNewCustomers : 0,
      avgCpa: filteredTotalOrders > 0 ? filteredTotalSpend / filteredTotalOrders : 0,
      avgTicket: filteredTotalOrders > 0 ? filteredTotalRevenue / filteredTotalOrders : 0,
      totalSessions: filteredTotalSessions,
      avgConversionRate: filteredTotalSessions > 0 ? (filteredTotalOrders / filteredTotalSessions) * 100 : 0,
    };

    // Calculate national averages (for comparison in state details)
    const statesWithData = result.filter(s => s.orders > 0);
    const nationalAveragesCalc = {
      avgCac: statesWithData.length > 0 
        ? statesWithData.reduce((acc, s) => acc + s.cac, 0) / statesWithData.length 
        : 0,
      avgCpa: statesWithData.length > 0 
        ? statesWithData.reduce((acc, s) => acc + s.cpa, 0) / statesWithData.length 
        : 0,
      avgRoas: statesWithData.length > 0 
        ? statesWithData.reduce((acc, s) => acc + s.roas, 0) / statesWithData.length 
        : 0,
      avgMargin: statesWithData.length > 0 
        ? statesWithData.reduce((acc, s) => acc + s.marginPct, 0) / statesWithData.length 
        : 0,
      avgTicket: statesWithData.length > 0 
        ? statesWithData.reduce((acc, s) => acc + s.avgTicket, 0) / statesWithData.length 
        : 0,
      avgConversionRate: statesWithData.length > 0 
        ? statesWithData.reduce((acc, s) => acc + s.conversionRate, 0) / statesWithData.length 
        : 0,
    };

    // Calculate previous period for comparison
    let comparisonData: RegionalPerformanceComparison | null = null;
    if (previousOrdersData && previousKpiData) {
      const prevStateMap = new Map<string, { revenue: number; orders: number }>();
      
      for (const order of previousOrdersData) {
        const rawData = order.raw_data as Record<string, any> | null;
        let state: string | null = null;
        
        // Wbuy structure: cliente.uf
        if (rawData?.cliente?.uf) {
          state = normalizeState(rawData.cliente.uf);
        } else if (rawData?.customer?.address?.state) {
          state = normalizeState(rawData.customer.address.state);
        } else if (rawData?.shipping?.address?.state) {
          state = normalizeState(rawData.shipping.address.state);
        } else if (rawData?.state) {
          state = normalizeState(rawData.state);
        }
        
        if (!state) continue;
        
        const region = getStateRegion(state);
        if (regionFilter !== "all" && region !== regionFilter) continue;
        
        const current = prevStateMap.get(state) || { revenue: 0, orders: 0 };
        current.revenue += order.total || 0;
        current.orders += 1;
        prevStateMap.set(state, current);
      }

      const prevTotalRevenue = Array.from(prevStateMap.values()).reduce((acc, v) => acc + v.revenue, 0);
      const prevTotalOrders = Array.from(prevStateMap.values()).reduce((acc, v) => acc + v.orders, 0);
      const prevTotalSpend = previousKpiData.totalSpend || 0;

      comparisonData = {
        current: calculatedTotals,
        previous: {
          totalRevenue: prevTotalRevenue,
          totalOrders: prevTotalOrders,
          totalSpend: prevTotalSpend,
          totalSpendMeta: previousKpiData.totalSpendMeta || 0,
          totalSpendGoogle: previousKpiData.totalSpendGoogle || 0,
          totalSpendTiktok: previousKpiData.totalSpendTiktok || 0,
          avgRoas: prevTotalSpend > 0 ? prevTotalRevenue / prevTotalSpend : 0,
          avgMargin: prevTotalRevenue > 0 ? ((prevTotalRevenue - prevTotalSpend) / prevTotalRevenue) * 100 : 0,
          totalNewCustomers: 0, // Not calculated for previous period
          avgCac: 0,
          avgCpa: prevTotalOrders > 0 ? prevTotalSpend / prevTotalOrders : 0,
          avgTicket: prevTotalOrders > 0 ? prevTotalRevenue / prevTotalOrders : 0,
          totalSessions: 0,
          avgConversionRate: 0,
        },
      };
    }

    return {
      stateData: result,
      totals: calculatedTotals,
      nationalAverages: nationalAveragesCalc,
      comparison: comparisonData,
    };
  }, [ordersData, kpiData, newCustomersData, regionalData, regionFilter, previousOrdersData, previousKpiData]);

  return {
    data: stateData,
    totals,
    comparison,
    nationalAverages,
    isLoading: ordersLoading || kpiLoading || newCustomersLoading || regionalLoading || previousOrdersLoading || previousKpiLoading,
    isError: false,
  };
}
