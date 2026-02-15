import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { useMemo } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { getEndOfDayInSaoPaulo, getStartOfDayInSaoPaulo } from "@/lib/timezone";

export type BrazilianRegion = "norte" | "nordeste" | "centro-oeste" | "sudeste" | "sul";

export interface RegionalPerformanceData {
  state: string;
  stateName: string;
  region: BrazilianRegion;
  revenue: number;
  orders: number;
  // REAL spend by platform (from ads_spend_by_region table)
  spendMeta: number;
  spendGoogle: number;
  spendTiktok: number;
  estimatedSpend: number; // Total real spend (meta + google + tiktok)
  roas: number;
  marginPct: number;
  marginValue: number;
  newCustomers: number;
  cac: number;
  cpa: number;
  avgTicket: number;
  sessions: number;
  conversionRate: number;
  // Additional metrics from ads platforms
  impressions: number;
  clicks: number;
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
  hasRealSpendData: boolean; // Indicates if real spend data is available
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

  const SAO_PAULO_TZ = "America/Sao_Paulo";

  // Calculate date range - normalize to start/end of day for consistent cache keys
  const endDate = useMemo(() => {
    if (customEndDate) return customEndDate;
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d;
  }, [customEndDate]);
  
  const startDate = useMemo(() => {
    if (customStartDate) return customStartDate;
    const d = new Date();
    d.setDate(d.getDate() - days);
    d.setHours(0, 0, 0, 0);
    return d;
  }, [customStartDate, days]);
  
  // Create stable date strings for query keys using São Paulo timezone
  // This prevents UTC conversion issues (e.g., 06/02 00:00 BRT becoming 05/02 in UTC)
  const startDateStr = formatInTimeZone(startDate, SAO_PAULO_TZ, "yyyy-MM-dd");
  const endDateStr = formatInTimeZone(endDate, SAO_PAULO_TZ, "yyyy-MM-dd");
  
  // Calculate previous period for comparison
  const daysDiff = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  const previousEndDate = new Date(startDate);
  previousEndDate.setDate(previousEndDate.getDate() - 1);
  const previousStartDate = new Date(previousEndDate);
  previousStartDate.setDate(previousStartDate.getDate() - daysDiff);

  // Timestamp boundaries (inclusive) in São Paulo timezone
  // IMPORTANT: using only yyyy-MM-dd on a timestamp column makes the end date equal 00:00,
  // which forces users to select the next day to see data.
  const startTs = getStartOfDayInSaoPaulo(startDate);
  const endTs = getEndOfDayInSaoPaulo(endDate);
  const previousStartTs = getStartOfDayInSaoPaulo(previousStartDate);
  const previousEndTs = getEndOfDayInSaoPaulo(previousEndDate);

  // Fetch orders with state data (current period)
  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    // Include timestamp boundaries in the key so we don't reuse stale cached results
    // from older implementations that queried only by yyyy-MM-dd.
    queryKey: ["regional-orders", currentAccount?.id, startTs, endTs],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("ecommerce_orders")
        .select("total, is_paid, raw_data, customer_email")
        .eq("account_id", currentAccount.id)
        .gte("order_date", startTs)
        .lte("order_date", endTs)
        .eq("is_paid", true);

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
    staleTime: 5 * 60 * 1000, // 5 min cache
  });

  // Calculate previous period strings using São Paulo timezone
  const previousStartDateStr = formatInTimeZone(previousStartDate, SAO_PAULO_TZ, "yyyy-MM-dd");
  const previousEndDateStr = formatInTimeZone(previousEndDate, SAO_PAULO_TZ, "yyyy-MM-dd");

  // Fetch orders (previous period for comparison)
  const { data: previousOrdersData, isLoading: previousOrdersLoading } = useQuery({
    queryKey: ["regional-orders-previous", currentAccount?.id, previousStartTs, previousEndTs],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("ecommerce_orders")
        .select("total, is_paid, raw_data, customer_email")
        .eq("account_id", currentAccount.id)
        .gte("order_date", previousStartTs)
        .lte("order_date", previousEndTs)
        .eq("is_paid", true);

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
    staleTime: 5 * 60 * 1000,
  });

  // Fetch new customers (first_order_date in period)
  const { data: newCustomersData, isLoading: newCustomersLoading } = useQuery({
    queryKey: ["regional-new-customers", currentAccount?.id, startTs, endTs],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("customer_rfv_summary")
        .select("customer_email, state, first_order_date")
        .eq("account_id", currentAccount.id)
        .gte("first_order_date", startTs)
        .lte("first_order_date", endTs);

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
    staleTime: 5 * 60 * 1000,
  });

  // Fetch REAL regional spend data from ads_spend_by_region
  const { data: realRegionalSpendData, isLoading: realSpendLoading } = useQuery({
    queryKey: ["regional-real-spend", currentAccount?.id, startDateStr, endDateStr],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("ads_spend_by_region")
        .select("region, provider, spend, impressions, clicks, conversions, conversion_value")
        .eq("account_id", currentAccount.id)
        .gte("date", startDateStr)
        .lte("date", endDateStr);

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
    staleTime: 5 * 60 * 1000,
  });

  // Fetch previous period real spend
  const { data: previousRealSpendData, isLoading: previousRealSpendLoading } = useQuery({
    queryKey: ["regional-real-spend-previous", currentAccount?.id, previousStartDateStr, previousEndDateStr],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("ads_spend_by_region")
        .select("region, provider, spend, impressions, clicks")
        .eq("account_id", currentAccount.id)
        .gte("date", previousStartDateStr)
        .lte("date", previousEndDateStr);

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
    staleTime: 5 * 60 * 1000,
  });

  // Fetch regional session data
  // Use precise timestamps for cache key consistency, but query with date strings
  // since kpi_daily_by_region.date is a date column (not timestamp)
  const { data: regionalData, isLoading: regionalLoading } = useQuery({
    queryKey: ["regional-sessions", currentAccount?.id, startTs, endTs],
    queryFn: async () => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("kpi_daily_by_region")
        .select("region, sessions, date")
        .eq("account_id", currentAccount.id)
        .gte("date", startDateStr)
        .lte("date", endDateStr);

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAccount?.id,
    staleTime: 5 * 60 * 1000,
  });

  // Aggregate real spend data by state and provider
  const realSpendByState = useMemo(() => {
    const map = new Map<string, {
      meta: number;
      google: number;
      tiktok: number;
      total: number;
      impressions: number;
      clicks: number;
    }>();

    for (const row of realRegionalSpendData || []) {
      const state = row.region; // Already normalized UF in the table
      if (!state || !STATE_NAMES[state]) continue;

      if (!map.has(state)) {
        map.set(state, { meta: 0, google: 0, tiktok: 0, total: 0, impressions: 0, clicks: 0 });
      }
      const current = map.get(state)!;

      const spend = row.spend || 0;
      if (row.provider === "meta_ads") {
        current.meta += spend;
      } else if (row.provider === "google_ads") {
        current.google += spend;
      } else if (row.provider === "tiktok_ads") {
        current.tiktok += spend;
      }

      current.total = current.meta + current.google + current.tiktok;
      current.impressions += row.impressions || 0;
      current.clicks += row.clicks || 0;
    }

    return map;
  }, [realRegionalSpendData]);

  // Aggregate previous period real spend
  const previousRealSpendByState = useMemo(() => {
    const map = new Map<string, {
      meta: number;
      google: number;
      tiktok: number;
      total: number;
    }>();

    for (const row of previousRealSpendData || []) {
      const state = row.region;
      if (!state || !STATE_NAMES[state]) continue;

      if (!map.has(state)) {
        map.set(state, { meta: 0, google: 0, tiktok: 0, total: 0 });
      }
      const current = map.get(state)!;

      const spend = row.spend || 0;
      if (row.provider === "meta_ads") {
        current.meta += spend;
      } else if (row.provider === "google_ads") {
        current.google += spend;
      } else if (row.provider === "tiktok_ads") {
        current.tiktok += spend;
      }

      current.total = current.meta + current.google + current.tiktok;
    }

    return map;
  }, [previousRealSpendData]);

  // Check if we have real spend data
  const hasRealSpendData = realSpendByState.size > 0;

  const { stateData, totals, nationalAverages, comparison } = useMemo(() => {
    if (!ordersData) {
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
      // Bagy structure: address.state
      else if (rawData?.address?.state) {
        state = normalizeState(rawData.address.state);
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

    // Build state data using REAL spend from ads_spend_by_region
    const result: RegionalPerformanceData[] = [];
    
    // Get all states that have either orders OR real spend data
    const allStates = new Set([
      ...stateMap.keys(),
      ...realSpendByState.keys(),
    ]);
    
    for (const state of allStates) {
      const regionType = getStateRegion(state);
      
      // Apply region filter
      if (regionFilter !== "all" && regionType !== regionFilter) continue;
      
      const orderData = stateMap.get(state) || { revenue: 0, orders: 0 };
      const spendData = realSpendByState.get(state) || { meta: 0, google: 0, tiktok: 0, total: 0, impressions: 0, clicks: 0 };
      
      // Use REAL spend data directly (not estimated!)
      const spendMeta = spendData.meta;
      const spendGoogle = spendData.google;
      const spendTiktok = spendData.tiktok;
      const totalSpend = spendData.total;
      
      const marginValue = orderData.revenue - totalSpend;
      // Margem = quanto % o investimento representa do faturamento (spend / revenue)
      const marginPct = orderData.revenue > 0 ? (totalSpend / orderData.revenue) * 100 : 0;
      const roas = totalSpend > 0 ? orderData.revenue / totalSpend : 0;
      
      const sessions = sessionsByState.get(state) || 0;
      const conversionRate = sessions > 0 ? (orderData.orders / sessions) * 100 : 0;
      
      const newCustomers = newCustomersByState.get(state) || 0;
      const cac = newCustomers > 0 ? totalSpend / newCustomers : 0;
      const cpa = orderData.orders > 0 ? totalSpend / orderData.orders : 0;
      const avgTicket = orderData.orders > 0 ? orderData.revenue / orderData.orders : 0;
      
      result.push({
        state,
        stateName: STATE_NAMES[state] || state,
        region: regionType,
        revenue: orderData.revenue,
        orders: orderData.orders,
        spendMeta,
        spendGoogle,
        spendTiktok,
        estimatedSpend: totalSpend, // Now it's REAL spend, not estimated
        roas,
        marginPct,
        marginValue,
        newCustomers,
        cac,
        cpa,
        avgTicket,
        sessions,
        conversionRate,
        impressions: spendData.impressions,
        clicks: spendData.clicks,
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
      avgMargin: filteredTotalRevenue > 0 ? (filteredTotalSpend / filteredTotalRevenue) * 100 : 0,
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

    // Calculate previous period for comparison using real spend data
    let comparisonData: RegionalPerformanceComparison | null = null;
    if (previousOrdersData) {
      const prevStateMap = new Map<string, { revenue: number; orders: number }>();
      
      for (const order of previousOrdersData) {
        const rawData = order.raw_data as Record<string, any> | null;
        let state: string | null = null;
        
        // Wbuy structure: cliente.uf
        if (rawData?.cliente?.uf) {
          state = normalizeState(rawData.cliente.uf);
        } else if (rawData?.address?.state) {
          state = normalizeState(rawData.address.state);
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
      
      // Calculate previous period spend from real data
      let prevTotalSpend = 0;
      let prevTotalSpendMeta = 0;
      let prevTotalSpendGoogle = 0;
      let prevTotalSpendTiktok = 0;
      
      for (const [, data] of previousRealSpendByState) {
        prevTotalSpend += data.total;
        prevTotalSpendMeta += data.meta;
        prevTotalSpendGoogle += data.google;
        prevTotalSpendTiktok += data.tiktok;
      }

      comparisonData = {
        current: calculatedTotals,
        previous: {
          totalRevenue: prevTotalRevenue,
          totalOrders: prevTotalOrders,
          totalSpend: prevTotalSpend,
          totalSpendMeta: prevTotalSpendMeta,
          totalSpendGoogle: prevTotalSpendGoogle,
          totalSpendTiktok: prevTotalSpendTiktok,
          avgRoas: prevTotalSpend > 0 ? prevTotalRevenue / prevTotalSpend : 0,
          avgMargin: prevTotalRevenue > 0 ? (prevTotalSpend / prevTotalRevenue) * 100 : 0,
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
  }, [ordersData, newCustomersData, regionalData, regionFilter, previousOrdersData, realSpendByState, previousRealSpendByState]);

  return {
    data: stateData,
    totals,
    comparison,
    nationalAverages,
    isLoading: ordersLoading || newCustomersLoading || regionalLoading || previousOrdersLoading || realSpendLoading || previousRealSpendLoading,
    isError: false,
    hasRealSpendData,
  };
}
