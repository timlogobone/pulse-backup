import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format, eachDayOfInterval, isBefore, isEqual } from "date-fns";
import { ptBR } from "date-fns/locale";
import { getStartOfDayInSaoPaulo, getEndOfDayInSaoPaulo, extractDateInSaoPaulo } from "@/lib/timezone";

export interface DailyChartPoint {
  date: string;
  label: string;
  value: number;
  previousValue?: number;
}

export interface OverviewChartData {
  revenueByDay: DailyChartPoint[];
  sessionsByDay: DailyChartPoint[];
  ordersByDay: DailyChartPoint[];
  productsByDay: DailyChartPoint[];
  // Summary values for highlight cards
  cardPaymentValue: number;
  cardPaymentProfit: number;
  // Comparison data
  previousRevenueByDay: DailyChartPoint[];
  previousSessionsByDay: DailyChartPoint[];
  previousOrdersByDay: DailyChartPoint[];
  previousProductsByDay: DailyChartPoint[];
}

export function useOverviewCharts(
  startDate: Date,
  endDate: Date,
  compStartDate: Date | null,
  compEndDate: Date | null,
  normalizeDays?: number
) {
  const { currentAccount } = useApp();
  
  const startStr = format(startDate, "yyyy-MM-dd");
  const endStr = format(endDate, "yyyy-MM-dd");
  const prevStartStr = compStartDate ? format(compStartDate, "yyyy-MM-dd") : null;
  const prevEndStr = compEndDate ? format(compEndDate, "yyyy-MM-dd") : null;

  return useQuery({
    queryKey: ["overview-charts", currentAccount?.id, startStr, endStr, prevStartStr, prevEndStr, normalizeDays],
    queryFn: async (): Promise<OverviewChartData> => {
      if (!currentAccount?.id) {
        return { 
          revenueByDay: [], 
          sessionsByDay: [], 
          ordersByDay: [], 
          productsByDay: [],
          cardPaymentValue: 0,
          cardPaymentProfit: 0,
          previousRevenueByDay: [],
          previousSessionsByDay: [],
          previousOrdersByDay: [],
          previousProductsByDay: []
        };
      }

      // Get current period KPI data
      const { data: kpiData, error: kpiError } = await supabase
        .from("kpi_daily")
        .select("date, revenue, sessions, orders_paid")
        .eq("account_id", currentAccount.id)
        .gte("date", startStr)
        .lte("date", endStr)
        .order("date");

      if (kpiError) throw kpiError;

      // Get comparison period KPI data (skip if no comparison)
      let prevKpiData: typeof kpiData = [];
      if (prevStartStr && prevEndStr) {
        const { data, error: prevKpiError } = await supabase
          .from("kpi_daily")
          .select("date, revenue, sessions, orders_paid")
          .eq("account_id", currentAccount.id)
          .gte("date", prevStartStr)
          .lte("date", prevEndStr)
          .order("date");

        if (prevKpiError) throw prevKpiError;
        prevKpiData = data;
      }

      // Get current period orders data with raw_data for products
      const { data: ordersData, error: ordersError } = await supabase
        .from("ecommerce_orders")
        .select("order_date, subtotal, total, is_paid, raw_data")
        .eq("account_id", currentAccount.id)
        .eq("is_paid", true)
        .gte("order_date", getStartOfDayInSaoPaulo(startDate))
        .lte("order_date", getEndOfDayInSaoPaulo(endDate));

      if (ordersError) throw ordersError;

      // Get comparison period orders data (skip if no comparison)
      let prevOrdersData: typeof ordersData = [];
      if (prevStartStr && prevEndStr && compStartDate && compEndDate) {
        const { data, error: prevOrdersError } = await supabase
          .from("ecommerce_orders")
          .select("order_date, subtotal, total, is_paid, raw_data")
          .eq("account_id", currentAccount.id)
          .eq("is_paid", true)
          .gte("order_date", getStartOfDayInSaoPaulo(compStartDate))
          .lte("order_date", getEndOfDayInSaoPaulo(compEndDate));

        if (prevOrdersError) throw prevOrdersError;
        prevOrdersData = data;
      }

      // Helper to count products per day (using São Paulo timezone)
      const countProductsByDay = (orders: typeof ordersData) => {
        const map = new Map<string, number>();
        (orders || []).forEach(order => {
          const dateStr = extractDateInSaoPaulo(order.order_date);
          const rawData = order.raw_data as any;
          const products = rawData?.produtos || rawData?.items || [];
          let productCount = 0;
          products.forEach((p: any) => {
            // Force numeric conversion to prevent string concatenation
            productCount += Number(p.qtd) || Number(p.quantidade) || Number(p.quantity) || 1;
          });
          map.set(dateStr, (map.get(dateStr) || 0) + productCount);
        });
        return map;
      };

      const productsByDayMap = countProductsByDay(ordersData);
      const prevProductsByDayMap = countProductsByDay(prevOrdersData);

      // Card payment values (current period only)
      let cardPaymentValue = 0;
      let cardPaymentProfit = 0;

      (ordersData || []).forEach(order => {
        const rawData = order.raw_data as any;
        const paymentType = (rawData?.pagamento?.tipo || rawData?.payment?.name || rawData?.payment?.method || rawData?.payment_method || "").toLowerCase();
        const isCard = paymentType.includes("cart") || 
                      paymentType.includes("credit") ||
                      paymentType.includes("crédito") ||
                      paymentType.includes("credito");
        if (isCard) {
          cardPaymentValue += order.total || 0;
          cardPaymentProfit += order.subtotal || 0;
        }
      });

      // Build current period daily charts
      const today = new Date();
      const days = eachDayOfInterval({ start: startDate, end: endDate })
        .filter(d => isBefore(d, today) || isEqual(d, today));
      
      const revenueByDay: DailyChartPoint[] = [];
      const sessionsByDay: DailyChartPoint[] = [];
      const ordersByDay: DailyChartPoint[] = [];
      const productsByDay: DailyChartPoint[] = [];

      days.forEach(day => {
        const dateStr = format(day, "yyyy-MM-dd");
        const existing = kpiData?.find((d) => d.date === dateStr);
        const label = format(day, "dd/MM", { locale: ptBR });

        revenueByDay.push({ date: dateStr, label, value: existing?.revenue || 0 });
        sessionsByDay.push({ date: dateStr, label, value: existing?.sessions || 0 });
        ordersByDay.push({ date: dateStr, label, value: existing?.orders_paid || 0 });
        productsByDay.push({ date: dateStr, label, value: productsByDayMap.get(dateStr) || 0 });
      });

      // Build comparison period daily charts
      const previousRevenueByDay: DailyChartPoint[] = [];
      const previousSessionsByDay: DailyChartPoint[] = [];
      const previousOrdersByDay: DailyChartPoint[] = [];
      const previousProductsByDay: DailyChartPoint[] = [];

      if (compStartDate && compEndDate) {
        const prevDays = eachDayOfInterval({ start: compStartDate, end: compEndDate });
        prevDays.forEach((day, index) => {
          const dateStr = format(day, "yyyy-MM-dd");
          const existing = prevKpiData?.find((d) => d.date === dateStr);
          const label = `Dia ${index + 1}`;

          previousRevenueByDay.push({ date: dateStr, label, value: existing?.revenue || 0 });
          previousSessionsByDay.push({ date: dateStr, label, value: existing?.sessions || 0 });
          previousOrdersByDay.push({ date: dateStr, label, value: existing?.orders_paid || 0 });
          previousProductsByDay.push({ date: dateStr, label, value: prevProductsByDayMap.get(dateStr) || 0 });
        });
      }

      return { 
        revenueByDay, 
        sessionsByDay, 
        ordersByDay, 
        productsByDay,
        cardPaymentValue,
        cardPaymentProfit,
        previousRevenueByDay,
        previousSessionsByDay,
        previousOrdersByDay,
        previousProductsByDay
      };
    },
    enabled: !!currentAccount?.id,
  });
}
