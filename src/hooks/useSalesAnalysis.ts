import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format, startOfMonth, endOfMonth, eachMonthOfInterval, subMonths, getDay, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { getStartOfDayInSaoPaulo, getEndOfDayInSaoPaulo, extractDateInSaoPaulo } from "@/lib/timezone";

export interface DailySalesData {
  date: string;
  revenue: number;
  orders: number;
  products: number;
  ticket: number;
}

export interface DailyTableData {
  date: string;
  paidOrders: number;
  itemsRevenue: number;
  billedRevenue: number;
  shippingValue: number;
  capturedRevenue: number;
  createdOrders: number;
}

export interface MonthlySalesData {
  month: string;
  monthLabel: string;
  ordersProducts: number;
  avgProductsPerOrder: number;
  ordersCount: number;
  couponUsage: number;
  couponPercentage: number;
  grossRevenue: number;
  avgTicket: number;
  aov: number;
}

export interface BreakdownItem {
  name: string;
  value: number;
  percentage: number;
}

export interface ProductItem {
  name: string;
  qty: number;
  revenue: number;
  ticket: number;
  dailyAvg?: number;
}

export interface CouponItem {
  code: string;
  count: number;
  value: number;
}

export interface RegionItem {
  region: string;
  revenue: number;
  orders: number;
  avgShipping: number;
}

export interface StateItem {
  state: string;
  revenue: number;
  orders: number;
  avgShipping: number;
  totalRevenue: number;
}

export interface CityItem {
  city: string;
  orders: number;
}

export interface CategoryItem {
  category: string;
  revenue: number;
}

export interface WeekdayItem {
  weekday: string;
  weekdayIndex: number;
  revenue: number;
}

export interface ConversionData {
  date: string;
  convRate: number;
  orders: number;
  sessions: number;
}

export interface WeekdayConversionData {
  weekday: string;
  weekdayIndex: number;
  convRate: number;
  orders: number;
  sessions: number;
}

export interface PaymentApprovalItem {
  paymentMethod: string;
  approvalRateValue: number;
  approvalRateOrders: number;
  paidOrders: number;
  createdOrders: number;
  paidValue: number;
  createdValue: number;
}

export interface InstallmentApprovalItem {
  installments: string;
  paidOrders: number;
  createdOrders: number;
  approvalRate: number;
  paidValue: number;
  createdValue: number;
  approvalRateValue: number;
}

export interface ProductScatterItem {
  name: string;
  qty: number;
  ticket: number;
  revenue: number;
}

export interface ComparisonAggregates {
  byRegion: Map<string, { revenue: number; orders: number }>;
  byState: Map<string, { revenue: number; orders: number }>;
  byCategory: Map<string, number>;
  byCity: Map<string, number>;
}

export interface SalesAnalysisData {
  // Summary cards
  totalRevenue: number;
  totalOrders: number;
  totalProducts: number;
  avgTicket: number;
  pendingOrders: number;
  
  // Daily data for charts
  dailyData: DailySalesData[];
  
  // Daily table data
  dailyTableData: DailyTableData[];
  
  // Monthly data for table
  monthlyData: MonthlySalesData[];
  
  // Monthly chart data (last 12 months)
  monthlyChartData: { month: string; revenue: number }[];
  
  // Breakdowns
  byState: BreakdownItem[];
  byPaymentMethod: BreakdownItem[];
  byCategory: BreakdownItem[];
  
  // Region & State detailed
  byRegion: RegionItem[];
  byStateDetailed: StateItem[];
  
  // City
  byCity: CityItem[];
  
  // Category table
  categoryTable: CategoryItem[];
  
  // Weekday revenue (profitable days)
  byWeekday: WeekdayItem[];
  
  // Conversion data
  dailyConversionData: ConversionData[];
  weekdayConversionData: WeekdayConversionData[];
  
  // Products (legacy)
  topProductsByQty: ProductItem[];
  topProductsByTicket: ProductItem[];
  
  // Product scatter data
  productScatterData: ProductScatterItem[];
  
  // Payment approval data
  paymentApproval: PaymentApprovalItem[];
  
  // Installment approval data
  installmentApproval: InstallmentApprovalItem[];
  
  // Coupons (legacy)
  couponsByQty: CouponItem[];
  
  // Comparison data
  comparisonData: {
    current: { revenue: number; orders: number; ticket: number };
    previous: { revenue: number; orders: number; ticket: number };
  };
  
  // Comparison aggregates for tables
  comparisonAggregates: ComparisonAggregates;
}

// UF to Region mapping
const UF_TO_REGION: Record<string, string> = {
  "AC": "Norte", "AM": "Norte", "AP": "Norte", "PA": "Norte", "RO": "Norte", "RR": "Norte", "TO": "Norte",
  "AL": "Nordeste", "BA": "Nordeste", "CE": "Nordeste", "MA": "Nordeste", "PB": "Nordeste", 
  "PE": "Nordeste", "PI": "Nordeste", "RN": "Nordeste", "SE": "Nordeste",
  "DF": "Centro Oeste", "GO": "Centro Oeste", "MS": "Centro Oeste", "MT": "Centro Oeste",
  "ES": "Sudeste", "MG": "Sudeste", "RJ": "Sudeste", "SP": "Sudeste",
  "PR": "Sul", "RS": "Sul", "SC": "Sul"
};

const WEEKDAY_NAMES = [
  "Domingo", "Segunda-Feira", "Terça-Feira", "Quarta-Feira", 
  "Quinta-Feira", "Sexta-Feira", "Sábado"
];

export interface SalesFilters {
  category: string | null;
  paymentMethod: string | null;
}

export function useSalesAnalysis(
  startDate: Date, 
  endDate: Date, 
  compStartDate?: Date, 
  compEndDate?: Date,
  filters?: SalesFilters
) {
  const { currentAccount } = useApp();

  const startStr = getStartOfDayInSaoPaulo(startDate);
  const endStr = getEndOfDayInSaoPaulo(endDate);
  
  const compStartStr = compStartDate ? getStartOfDayInSaoPaulo(compStartDate) : null;
  const compEndStr = compEndDate ? getEndOfDayInSaoPaulo(compEndDate) : null;

  return useQuery({
    queryKey: ["sales-analysis", currentAccount?.id, startStr, endStr, compStartStr, compEndStr, filters?.category, filters?.paymentMethod],
    queryFn: async (): Promise<SalesAnalysisData> => {
      if (!currentAccount?.id) {
        return getEmptyData();
      }

      // Fetch orders for current period
      const { data: orders, error } = await supabase
        .from("ecommerce_orders")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("order_date", startStr)
        .lte("order_date", endStr);

      if (error) throw error;

      // Fetch KPI daily for sessions (conversion rate)
      const { data: kpiDaily } = await supabase
        .from("kpi_daily")
        .select("date, sessions, orders_paid")
        .eq("account_id", currentAccount.id)
        .gte("date", format(startDate, "yyyy-MM-dd"))
        .lte("date", format(endDate, "yyyy-MM-dd"));

      // Fetch comparison period orders
      let compOrders: any[] = [];
      if (compStartStr && compEndStr) {
        const { data: compData } = await supabase
          .from("ecommerce_orders")
          .select("*")
          .eq("account_id", currentAccount.id)
          .gte("order_date", compStartStr)
          .lte("order_date", compEndStr);
        compOrders = compData || [];
      }

      // Fetch last 12 months for monthly chart
      const last12Start = format(startOfMonth(subMonths(new Date(), 11)), "yyyy-MM-dd'T'00:00:00");
      const { data: monthlyOrders } = await supabase
        .from("ecommerce_orders")
        .select("order_date, subtotal, is_paid")
        .eq("account_id", currentAccount.id)
        .eq("is_paid", true)
        .gte("order_date", last12Start);

      // Apply filters to orders
      const filteredOrders = applyFilters(orders || [], filters);
      const filteredCompOrders = applyFilters(compOrders, filters);

      return processOrders(filteredOrders, filteredCompOrders, monthlyOrders || [], kpiDaily || [], startDate, endDate, orders || []);
    },
    enabled: !!currentAccount?.id,
  });
}

// Helper function to apply filters
function applyFilters(orders: any[], filters?: SalesFilters): any[] {
  if (!filters) return orders;
  
  return orders.filter(order => {
    const rawData = order.raw_data as any;
    
    // Filter by payment method
    if (filters.paymentMethod) {
      const payment = rawData?.pagamento?.tipo || rawData?.payment?.name || rawData?.payment?.method || rawData?.payment_method || "Outros";
      if (payment !== filters.paymentMethod) return false;
    }
    
    // Filter by category (check if any product matches)
    if (filters.category) {
      const produtos = rawData?.produtos || rawData?.items || [];
      const hasCategory = produtos.some((p: any) => {
        const category = p.categoria || p.site_category || p.category || "Outros";
        return category === filters.category;
      });
      if (!hasCategory) return false;
    }
    
    return true;
  });
}

function getEmptyData(): SalesAnalysisData {
  return {
    totalRevenue: 0,
    totalOrders: 0,
    totalProducts: 0,
    avgTicket: 0,
    pendingOrders: 0,
    dailyData: [],
    dailyTableData: [],
    monthlyData: [],
    monthlyChartData: [],
    byState: [],
    byPaymentMethod: [],
    byCategory: [],
    byRegion: [],
    byStateDetailed: [],
    byCity: [],
    categoryTable: [],
    byWeekday: [],
    dailyConversionData: [],
    weekdayConversionData: [],
    topProductsByQty: [],
    topProductsByTicket: [],
    productScatterData: [],
    paymentApproval: [],
    installmentApproval: [],
    couponsByQty: [],
    comparisonData: {
      current: { revenue: 0, orders: 0, ticket: 0 },
      previous: { revenue: 0, orders: 0, ticket: 0 },
    },
    comparisonAggregates: {
      byRegion: new Map(),
      byState: new Map(),
      byCategory: new Map(),
      byCity: new Map(),
    },
  };
}

function processOrders(
  orders: any[], 
  compOrders: any[], 
  monthlyOrders: any[],
  kpiDaily: any[],
  startDate: Date,
  endDate: Date,
  allOrders?: any[]
): SalesAnalysisData {
  const paidOrders = orders.filter(o => o.is_paid);
  const pendingOrders = orders.filter(o => !o.is_paid);
  const compPaidOrders = compOrders.filter(o => o.is_paid);

  // Summary metrics
  const totalRevenue = paidOrders.reduce((sum, o) => sum + (o.subtotal || 0), 0);
  const totalOrders = paidOrders.length;
  const avgTicket = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  // Maps for aggregation
  let totalProducts = 0;
  const productMap = new Map<string, { qty: number; revenue: number }>();
  const stateMap = new Map<string, number>();
  const paymentMap = new Map<string, number>();
  const categoryMap = new Map<string, number>();
  const couponTypeMap = new Map<string, number>();
  const couponCodeMap = new Map<string, { count: number; value: number }>();
  
  // Detailed state/region/city maps
  const stateDetailedMap = new Map<string, { revenue: number; orders: number; shipping: number; totalRevenue: number }>();
  const regionMap = new Map<string, { revenue: number; orders: number; shipping: number }>();
  const cityMap = new Map<string, number>();
  
  // Payment approval map (for ALL orders, not just paid)
  const paymentApprovalMap = new Map<string, {
    paidOrders: number;
    createdOrders: number;
    paidValue: number;
    createdValue: number;
  }>();
  
  // Installment approval map (card orders by installment count)
  const installmentApprovalMap = new Map<string, {
    paidOrders: number;
    createdOrders: number;
    paidValue: number;
    createdValue: number;
  }>();

  // Process ALL orders for payment approval
  orders.forEach(order => {
    const rawData = order.raw_data as any;
    const payment = rawData?.pagamento?.tipo || rawData?.payment?.name || rawData?.payment?.method || rawData?.payment_method || "Outros";
    const existing = paymentApprovalMap.get(payment) || { paidOrders: 0, createdOrders: 0, paidValue: 0, createdValue: 0 };
    
    existing.createdOrders += 1;
    existing.createdValue += (order.total || order.subtotal || 0);
    
    if (order.is_paid) {
      existing.paidOrders += 1;
      existing.paidValue += (order.subtotal || 0);
    }
    
    paymentApprovalMap.set(payment, existing);
    
    // Installment breakdown for card payments
    const isCard = /cart[aã]o|credit|cr[eé]dito|card/i.test(payment);
    if (isCard) {
      const parcelas = Number(rawData?.pagamento?.parcelas) || Number(rawData?.payment?.parcels) || Number(rawData?.installments) || 1;
      const key = `${parcelas}x`;
      const inst = installmentApprovalMap.get(key) || { paidOrders: 0, createdOrders: 0, paidValue: 0, createdValue: 0 };
      inst.createdOrders += 1;
      inst.createdValue += (order.total || order.subtotal || 0);
      if (order.is_paid) {
        inst.paidOrders += 1;
        inst.paidValue += (order.subtotal || 0);
      }
      installmentApprovalMap.set(key, inst);
    }
  });

  paidOrders.forEach(order => {
    const rawData = order.raw_data as any;
    const produtos = rawData?.produtos || rawData?.items || [];
    
    produtos.forEach((p: any) => {
      const qty = Number(p.qtd) || Number(p.quantidade) || Number(p.quantity) || 1;
      const unitValue = Number(p.valor) || Number(p.preco) || Number(p.price) || 0;
      const value = unitValue * qty;
      totalProducts += qty;
      
      const name = p.produto || p.nome || p.name || "Sem nome";
      const existing = productMap.get(name) || { qty: 0, revenue: 0 };
      productMap.set(name, { qty: existing.qty + qty, revenue: existing.revenue + value });
      
      // Category breakdown
      const category = p.categoria || p.site_category || p.category || "Outros";
      categoryMap.set(category, (categoryMap.get(category) || 0) + value);
    });

    // State breakdown (Wbuy + Bagy + generic)
    const state = rawData?.cliente?.uf || rawData?.address?.state || rawData?.shipping_address?.state || "Outros";
    stateMap.set(state, (stateMap.get(state) || 0) + (order.subtotal || 0));
    
    // State detailed
    const stateDetail = stateDetailedMap.get(state) || { revenue: 0, orders: 0, shipping: 0, totalRevenue: 0 };
    stateDetail.revenue += (order.subtotal || 0);
    stateDetail.orders += 1;
    stateDetail.shipping += (order.shipping || 0);
    stateDetail.totalRevenue += (order.total || order.subtotal || 0);
    stateDetailedMap.set(state, stateDetail);
    
    // Region
    const region = UF_TO_REGION[state] || "Outros";
    const regionDetail = regionMap.get(region) || { revenue: 0, orders: 0, shipping: 0 };
    regionDetail.revenue += (order.subtotal || 0);
    regionDetail.orders += 1;
    regionDetail.shipping += (order.shipping || 0);
    regionMap.set(region, regionDetail);
    
    // City (Wbuy + Bagy + generic)
    const city = rawData?.cliente?.cidade || rawData?.address?.city || rawData?.shipping_address?.city || "Outros";
    cityMap.set(city, (cityMap.get(city) || 0) + 1);

    // Payment method (Wbuy + Bagy + generic)
    const payment = rawData?.pagamento?.tipo || rawData?.payment?.name || rawData?.payment?.method || rawData?.payment_method || "Outros";
    paymentMap.set(payment, (paymentMap.get(payment) || 0) + (order.subtotal || 0));

    // Coupon type (Wbuy cupom + Bagy discounts[] + generic)
    const discounts = rawData?.discounts || [];
    const bagyHasCoupon = Array.isArray(discounts) && discounts.some((d: any) => d.type === "coupon" || d.code);
    if (rawData?.cupom || bagyHasCoupon || order.discount > 0) {
      const couponType = rawData?.cupom?.tipo || (bagyHasCoupon ? "Cupom" : "Desconto");
      couponTypeMap.set(couponType, (couponTypeMap.get(couponType) || 0) + (order.discount || 0));
      
      const couponCode = rawData?.cupom?.codigo || rawData?.cupom?.nome || 
        (bagyHasCoupon ? (discounts.find((d: any) => d.code)?.code || "SEM_CODIGO") : "SEM_CODIGO");
      const existing = couponCodeMap.get(couponCode) || { count: 0, value: 0 };
      couponCodeMap.set(couponCode, { count: existing.count + 1, value: existing.value + (order.discount || 0) });
    }
  });

  // Comparison aggregates
  const compRegionMap = new Map<string, { revenue: number; orders: number }>();
  const compStateMap = new Map<string, { revenue: number; orders: number }>();
  const compCategoryMap = new Map<string, number>();
  const compCityMap = new Map<string, number>();

  compPaidOrders.forEach(order => {
    const rawData = order.raw_data as any;
    const produtos = rawData?.produtos || rawData?.items || [];
    
    // Category
    produtos.forEach((p: any) => {
      const qty = Number(p.qtd) || Number(p.quantidade) || Number(p.quantity) || 1;
      const unitValue = Number(p.valor) || Number(p.preco) || Number(p.price) || 0;
      const value = unitValue * qty;
      const category = p.categoria || p.site_category || p.category || "Outros";
      compCategoryMap.set(category, (compCategoryMap.get(category) || 0) + value);
    });

    // State (Wbuy + Bagy + generic)
    const state = rawData?.cliente?.uf || rawData?.address?.state || rawData?.shipping_address?.state || "Outros";
    const existingState = compStateMap.get(state) || { revenue: 0, orders: 0 };
    existingState.revenue += (order.subtotal || 0);
    existingState.orders += 1;
    compStateMap.set(state, existingState);
    
    // Region
    const region = UF_TO_REGION[state] || "Outros";
    const existingRegion = compRegionMap.get(region) || { revenue: 0, orders: 0 };
    existingRegion.revenue += (order.subtotal || 0);
    existingRegion.orders += 1;
    compRegionMap.set(region, existingRegion);
    
    // City (Wbuy + Bagy + generic)
    const city = rawData?.cliente?.cidade || rawData?.address?.city || rawData?.shipping_address?.city || "Outros";
    compCityMap.set(city, (compCityMap.get(city) || 0) + 1);
  });

  // Daily aggregation (for all orders - captured & paid) using São Paulo timezone
  const dailyMap = new Map<string, { paid: DailySalesData; all: { orders: number; revenue: number; shipping: number } }>();
  
  orders.forEach(order => {
    const date = extractDateInSaoPaulo(order.order_date);
    const existing = dailyMap.get(date) || { 
      paid: { date, revenue: 0, orders: 0, products: 0, ticket: 0 },
      all: { orders: 0, revenue: 0, shipping: 0 }
    };
    
    const rawData = order.raw_data as any;
    const produtos = rawData?.produtos || rawData?.items || [];
    const productCount = produtos.reduce((sum: number, p: any) => sum + (Number(p.qtd) || Number(p.quantidade) || Number(p.quantity) || 1), 0);
    
    // All orders (captured)
    existing.all.orders += 1;
    existing.all.revenue += (order.total || order.subtotal || 0);
    existing.all.shipping += (order.shipping || 0);
    
    // Paid orders only
    if (order.is_paid) {
      existing.paid.revenue += order.subtotal || 0;
      existing.paid.orders += 1;
      existing.paid.products += productCount;
    }
    
    dailyMap.set(date, existing);
  });

  const dailyData: DailySalesData[] = [];
  const dailyTableData: DailyTableData[] = [];
  
  dailyMap.forEach((data, date) => {
    dailyData.push({
      ...data.paid,
      ticket: data.paid.orders > 0 ? data.paid.revenue / data.paid.orders : 0
    });
    
    dailyTableData.push({
      date,
      paidOrders: data.paid.orders,
      itemsRevenue: data.paid.revenue,
      billedRevenue: data.paid.revenue,
      shippingValue: data.all.shipping,
      capturedRevenue: data.all.revenue,
      createdOrders: data.all.orders,
    });
  });
  
  dailyData.sort((a, b) => a.date.localeCompare(b.date));
  dailyTableData.sort((a, b) => a.date.localeCompare(b.date));

  // Weekday revenue aggregation (profitable days) using São Paulo timezone
  const weekdayMap = new Map<number, number>();
  paidOrders.forEach(order => {
    const dateInSP = extractDateInSaoPaulo(order.order_date);
    const dayOfWeek = getDay(parseISO(dateInSP));
    weekdayMap.set(dayOfWeek, (weekdayMap.get(dayOfWeek) || 0) + (order.subtotal || 0));
  });
  
  const byWeekday: WeekdayItem[] = WEEKDAY_NAMES.map((name, index) => ({
    weekday: name,
    weekdayIndex: index,
    revenue: weekdayMap.get(index) || 0,
  }));

  // Conversion data from kpi_daily
  const kpiMap = new Map<string, { sessions: number; orders: number }>();
  (kpiDaily || []).forEach(kpi => {
    kpiMap.set(kpi.date, { sessions: kpi.sessions || 0, orders: kpi.orders_paid || 0 });
  });

  const dailyConversionData: ConversionData[] = dailyData.map(d => {
    const kpi = kpiMap.get(d.date);
    const sessions = kpi?.sessions || 0;
    const ordersFromKpi = kpi?.orders || d.orders;
    return {
      date: d.date,
      convRate: sessions > 0 ? (ordersFromKpi / sessions) * 100 : 0,
      orders: ordersFromKpi,
      sessions,
    };
  });

  // Weekday conversion data
  const weekdayConvMap = new Map<number, { orders: number; sessions: number }>();
  dailyConversionData.forEach(d => {
    const dayOfWeek = getDay(parseISO(d.date));
    const existing = weekdayConvMap.get(dayOfWeek) || { orders: 0, sessions: 0 };
    existing.orders += d.orders;
    existing.sessions += d.sessions;
    weekdayConvMap.set(dayOfWeek, existing);
  });

  const weekdayConversionData: WeekdayConversionData[] = WEEKDAY_NAMES.map((name, index) => {
    const data = weekdayConvMap.get(index) || { orders: 0, sessions: 0 };
    return {
      weekday: name,
      weekdayIndex: index,
      convRate: data.sessions > 0 ? (data.orders / data.sessions) * 100 : 0,
      orders: data.orders,
      sessions: data.sessions,
    };
  });

  // Monthly aggregation for table (last 12 months)
  const months = eachMonthOfInterval({
    start: startOfMonth(subMonths(new Date(), 11)),
    end: endOfMonth(new Date())
  });

  const monthlyData: MonthlySalesData[] = months.map(monthStart => {
    const monthEnd = endOfMonth(monthStart);
    const monthOrders = paidOrders.filter(o => {
      const d = new Date(o.order_date);
      return d >= monthStart && d <= monthEnd;
    });

    let monthProducts = 0;
    let monthCouponCount = 0;
    
    monthOrders.forEach(order => {
      const rawData = order.raw_data as any;
      const produtos = rawData?.produtos || rawData?.items || [];
      monthProducts += produtos.reduce((sum: number, p: any) => sum + (Number(p.qtd) || Number(p.quantidade) || Number(p.quantity) || 1), 0);
      const discounts = rawData?.discounts || [];
      const bagyHasCoupon = Array.isArray(discounts) && discounts.some((d: any) => d.type === "coupon" || d.code);
      if (rawData?.cupom || bagyHasCoupon || order.discount > 0) monthCouponCount++;
    });

    const monthRevenue = monthOrders.reduce((sum, o) => sum + (o.subtotal || 0), 0);
    const ordersCount = monthOrders.length;

    return {
      month: format(monthStart, "yyyy-MM"),
      monthLabel: format(monthStart, "MMM/yy", { locale: ptBR }),
      ordersProducts: monthProducts,
      avgProductsPerOrder: ordersCount > 0 ? monthProducts / ordersCount : 0,
      ordersCount,
      couponUsage: monthCouponCount,
      couponPercentage: ordersCount > 0 ? (monthCouponCount / ordersCount) * 100 : 0,
      grossRevenue: monthRevenue,
      avgTicket: ordersCount > 0 ? monthRevenue / ordersCount : 0,
      aov: ordersCount > 0 ? monthRevenue / ordersCount : 0,
    };
  });

  // Monthly chart data
  const monthlyChartMap = new Map<string, number>();
  (monthlyOrders || []).forEach(order => {
    const month = format(new Date(order.order_date), "MMM/yy", { locale: ptBR });
    monthlyChartMap.set(month, (monthlyChartMap.get(month) || 0) + (order.subtotal || 0));
  });

  const monthlyChartData = months.map(m => ({
    month: format(m, "MMM/yy", { locale: ptBR }),
    revenue: monthlyChartMap.get(format(m, "MMM/yy", { locale: ptBR })) || 0
  }));

  // Breakdowns
  const mapToBreakdown = (map: Map<string, number>, limit = 15): BreakdownItem[] => {
    const total = Array.from(map.values()).reduce((sum, v) => sum + v, 0);
    return Array.from(map.entries())
      .map(([name, value]) => ({
        name,
        value,
        percentage: total > 0 ? (value / total) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, limit);
  };

  // Region data
  const byRegion: RegionItem[] = Array.from(regionMap.entries())
    .map(([region, data]) => ({
      region,
      revenue: data.revenue,
      orders: data.orders,
      avgShipping: data.orders > 0 ? data.shipping / data.orders : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // State detailed data
  const byStateDetailed: StateItem[] = Array.from(stateDetailedMap.entries())
    .map(([state, data]) => ({
      state,
      revenue: data.revenue,
      orders: data.orders,
      avgShipping: data.orders > 0 ? data.shipping / data.orders : 0,
      totalRevenue: data.totalRevenue,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // City data
  const byCity: CityItem[] = Array.from(cityMap.entries())
    .map(([city, orders]) => ({ city, orders }))
    .sort((a, b) => b.orders - a.orders);

  // Category table
  const categoryTable: CategoryItem[] = Array.from(categoryMap.entries())
    .map(([category, revenue]) => ({ category, revenue }))
    .sort((a, b) => b.revenue - a.revenue);

  // Products
  const daysDiff = Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)));
  
  const topProductsByQty = Array.from(productMap.entries())
    .map(([name, data]) => ({
      name,
      qty: data.qty,
      revenue: data.revenue,
      ticket: data.qty > 0 ? data.revenue / data.qty : 0,
      dailyAvg: data.qty / daysDiff,
    }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 10);

  const topProductsByTicket = Array.from(productMap.entries())
    .map(([name, data]) => ({
      name,
      qty: data.qty,
      revenue: data.revenue,
      ticket: data.qty > 0 ? data.revenue / data.qty : 0,
      dailyAvg: data.qty / daysDiff,
    }))
    .sort((a, b) => b.ticket - a.ticket)
    .slice(0, 10);

  // Product scatter data (all products with qty > 0)
  const productScatterData: ProductScatterItem[] = Array.from(productMap.entries())
    .filter(([_, data]) => data.qty > 0)
    .map(([name, data]) => ({
      name,
      qty: data.qty,
      ticket: data.revenue / data.qty,
      revenue: data.revenue,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 50); // Limit to top 50 for performance

  // Payment approval data
  const paymentApproval: PaymentApprovalItem[] = Array.from(paymentApprovalMap.entries())
    .map(([paymentMethod, data]) => ({
      paymentMethod,
      approvalRateValue: data.createdValue > 0 ? (data.paidValue / data.createdValue) * 100 : 0,
      approvalRateOrders: data.createdOrders > 0 ? (data.paidOrders / data.createdOrders) * 100 : 0,
      paidOrders: data.paidOrders,
      createdOrders: data.createdOrders,
      paidValue: data.paidValue,
      createdValue: data.createdValue,
    }))
    .sort((a, b) => b.createdOrders - a.createdOrders);

  // Installment approval data
  const installmentApproval: InstallmentApprovalItem[] = Array.from(installmentApprovalMap.entries())
    .map(([installments, data]) => ({
      installments,
      paidOrders: data.paidOrders,
      createdOrders: data.createdOrders,
      approvalRate: data.createdOrders > 0 ? (data.paidOrders / data.createdOrders) * 100 : 0,
      paidValue: data.paidValue,
      createdValue: data.createdValue,
      approvalRateValue: data.createdValue > 0 ? (data.paidValue / data.createdValue) * 100 : 0,
    }))
    .sort((a, b) => {
      const aNum = parseInt(a.installments);
      const bNum = parseInt(b.installments);
      return aNum - bNum;
    });

  // Coupons by quantity
  const couponsByQty = Array.from(couponCodeMap.entries())
    .map(([code, data]) => ({ code, count: data.count, value: data.value }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  // Comparison data
  const compRevenue = compPaidOrders.reduce((sum, o) => sum + (o.subtotal || 0), 0);
  const compOrdersCount = compPaidOrders.length;

  return {
    totalRevenue,
    totalOrders,
    totalProducts,
    avgTicket,
    pendingOrders: pendingOrders.length,
    dailyData,
    dailyTableData,
    monthlyData,
    monthlyChartData,
    byState: mapToBreakdown(stateMap, 15),
    byPaymentMethod: mapToBreakdown(paymentMap, 10),
    byCategory: mapToBreakdown(categoryMap, 10),
    byRegion,
    byStateDetailed,
    byCity,
    categoryTable,
    byWeekday,
    dailyConversionData,
    weekdayConversionData,
    topProductsByQty,
    topProductsByTicket,
    productScatterData,
    paymentApproval,
    installmentApproval,
    couponsByQty,
    comparisonData: {
      current: { revenue: totalRevenue, orders: totalOrders, ticket: avgTicket },
      previous: { 
        revenue: compRevenue, 
        orders: compOrdersCount, 
        ticket: compOrdersCount > 0 ? compRevenue / compOrdersCount : 0 
      },
    },
    comparisonAggregates: {
      byRegion: compRegionMap,
      byState: compStateMap,
      byCategory: compCategoryMap,
      byCity: compCityMap,
    },
  };
}
