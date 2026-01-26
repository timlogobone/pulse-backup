import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format, startOfMonth, endOfMonth, eachMonthOfInterval, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";

export interface DailySalesData {
  date: string;
  revenue: number;
  orders: number;
  products: number;
  ticket: number;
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

export interface SalesAnalysisData {
  // Summary cards
  totalRevenue: number;
  totalOrders: number;
  totalProducts: number;
  avgTicket: number;
  pendingOrders: number;
  
  // Daily data for charts
  dailyData: DailySalesData[];
  
  // Monthly data for table
  monthlyData: MonthlySalesData[];
  
  // Monthly chart data (last 12 months)
  monthlyChartData: { month: string; revenue: number }[];
  
  // Breakdowns
  byState: BreakdownItem[];
  byPaymentMethod: BreakdownItem[];
  byCouponType: BreakdownItem[];
  
  // Products
  topProductsByQty: ProductItem[];
  topProductsByTicket: ProductItem[];
  
  // Coupons
  couponsByQty: CouponItem[];
  
  // Comparison data
  comparisonData: {
    current: { revenue: number; orders: number; ticket: number };
    previous: { revenue: number; orders: number; ticket: number };
  };
}

export function useSalesAnalysis(startDate: Date, endDate: Date, compStartDate?: Date, compEndDate?: Date) {
  const { currentAccount } = useApp();

  const startStr = format(startDate, "yyyy-MM-dd'T'00:00:00");
  const endStr = format(endDate, "yyyy-MM-dd'T'23:59:59");
  
  const compStartStr = compStartDate ? format(compStartDate, "yyyy-MM-dd'T'00:00:00") : null;
  const compEndStr = compEndDate ? format(compEndDate, "yyyy-MM-dd'T'23:59:59") : null;

  return useQuery({
    queryKey: ["sales-analysis", currentAccount?.id, startStr, endStr, compStartStr, compEndStr],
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

      return processOrders(orders || [], compOrders, monthlyOrders || [], startDate, endDate);
    },
    enabled: !!currentAccount?.id,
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
    monthlyData: [],
    monthlyChartData: [],
    byState: [],
    byPaymentMethod: [],
    byCouponType: [],
    topProductsByQty: [],
    topProductsByTicket: [],
    couponsByQty: [],
    comparisonData: {
      current: { revenue: 0, orders: 0, ticket: 0 },
      previous: { revenue: 0, orders: 0, ticket: 0 },
    },
  };
}

function processOrders(
  orders: any[], 
  compOrders: any[], 
  monthlyOrders: any[],
  startDate: Date,
  endDate: Date
): SalesAnalysisData {
  const paidOrders = orders.filter(o => o.is_paid);
  const pendingOrders = orders.filter(o => !o.is_paid);
  const compPaidOrders = compOrders.filter(o => o.is_paid);

  // Summary metrics
  const totalRevenue = paidOrders.reduce((sum, o) => sum + (o.subtotal || 0), 0);
  const totalOrders = paidOrders.length;
  const avgTicket = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  // Count products from raw_data
  let totalProducts = 0;
  const productMap = new Map<string, { qty: number; revenue: number }>();
  const stateMap = new Map<string, number>();
  const paymentMap = new Map<string, number>();
  const couponTypeMap = new Map<string, number>();
  const couponCodeMap = new Map<string, { count: number; value: number }>();

  paidOrders.forEach(order => {
    const rawData = order.raw_data as any;
    const produtos = rawData?.produtos || [];
    
    produtos.forEach((p: any) => {
      const qty = p.qtd || 1;
      const value = (p.valor || 0) * qty;
      totalProducts += qty;
      
      const name = p.nome || "Sem nome";
      const existing = productMap.get(name) || { qty: 0, revenue: 0 };
      productMap.set(name, { qty: existing.qty + qty, revenue: existing.revenue + value });
    });

    // State breakdown
    const state = rawData?.cliente?.uf || rawData?.shipping_address?.state || "Outros";
    stateMap.set(state, (stateMap.get(state) || 0) + (order.subtotal || 0));

    // Payment method
    const payment = rawData?.pagamento?.tipo || rawData?.payment_method || "Outros";
    paymentMap.set(payment, (paymentMap.get(payment) || 0) + (order.subtotal || 0));

    // Coupon type
    if (rawData?.cupom || order.discount > 0) {
      const couponType = rawData?.cupom?.tipo || "Desconto";
      couponTypeMap.set(couponType, (couponTypeMap.get(couponType) || 0) + (order.discount || 0));
      
      const couponCode = rawData?.cupom?.codigo || rawData?.cupom?.nome || "SEM_CODIGO";
      const existing = couponCodeMap.get(couponCode) || { count: 0, value: 0 };
      couponCodeMap.set(couponCode, { count: existing.count + 1, value: existing.value + (order.discount || 0) });
    }
  });

  // Daily aggregation
  const dailyMap = new Map<string, DailySalesData>();
  paidOrders.forEach(order => {
    const date = format(new Date(order.order_date), "yyyy-MM-dd");
    const existing = dailyMap.get(date) || { date, revenue: 0, orders: 0, products: 0, ticket: 0 };
    const rawData = order.raw_data as any;
    const produtos = rawData?.produtos || [];
    const productCount = produtos.reduce((sum: number, p: any) => sum + (p.qtd || 1), 0);
    
    existing.revenue += order.subtotal || 0;
    existing.orders += 1;
    existing.products += productCount;
    dailyMap.set(date, existing);
  });

  const dailyData = Array.from(dailyMap.values())
    .map(d => ({ ...d, ticket: d.orders > 0 ? d.revenue / d.orders : 0 }))
    .sort((a, b) => a.date.localeCompare(b.date));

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
      const produtos = rawData?.produtos || [];
      monthProducts += produtos.reduce((sum: number, p: any) => sum + (p.qtd || 1), 0);
      if (rawData?.cupom || order.discount > 0) monthCouponCount++;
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
  const mapToBreakdown = (map: Map<string, number>): BreakdownItem[] => {
    const total = Array.from(map.values()).reduce((sum, v) => sum + v, 0);
    return Array.from(map.entries())
      .map(([name, value]) => ({
        name,
        value,
        percentage: total > 0 ? (value / total) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  };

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
    monthlyData,
    monthlyChartData,
    byState: mapToBreakdown(stateMap),
    byPaymentMethod: mapToBreakdown(paymentMap),
    byCouponType: mapToBreakdown(couponTypeMap),
    topProductsByQty,
    topProductsByTicket,
    couponsByQty,
    comparisonData: {
      current: { revenue: totalRevenue, orders: totalOrders, ticket: avgTicket },
      previous: { 
        revenue: compRevenue, 
        orders: compOrdersCount, 
        ticket: compOrdersCount > 0 ? compRevenue / compOrdersCount : 0 
      },
    },
  };
}
