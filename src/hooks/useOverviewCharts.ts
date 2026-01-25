import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format, getDaysInMonth, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

export interface DailyChartPoint {
  date: string;
  label: string;
  value: number;
}

export interface OverviewChartData {
  revenueByDay: DailyChartPoint[];
  sessionsByDay: DailyChartPoint[];
  ordersByDay: DailyChartPoint[];
  productsByDay: DailyChartPoint[];
  // Summary values for highlight cards
  cardPaymentValue: number;
  cardPaymentProfit: number;
}

export function useOverviewCharts(year: number, month: number) {
  const { currentAccount } = useApp();
  
  const today = new Date();
  const currentDay = today.getFullYear() === year && today.getMonth() + 1 === month
    ? today.getDate()
    : getDaysInMonth(new Date(year, month - 1));

  const daysInMonth = getDaysInMonth(new Date(year, month - 1));
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;

  return useQuery({
    queryKey: ["overview-charts", currentAccount?.id, year, month],
    queryFn: async (): Promise<OverviewChartData> => {
      if (!currentAccount?.id) {
        return { 
          revenueByDay: [], 
          sessionsByDay: [], 
          ordersByDay: [], 
          productsByDay: [],
          cardPaymentValue: 0,
          cardPaymentProfit: 0
        };
      }

      // Get KPI data
      const { data: kpiData, error: kpiError } = await supabase
        .from("kpi_daily")
        .select("date, revenue, sessions, orders_paid")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate)
        .lte("date", endDate)
        .order("date");

      if (kpiError) throw kpiError;

      // Get orders data with raw_data for products
      const { data: ordersData, error: ordersError } = await supabase
        .from("ecommerce_orders")
        .select("order_date, subtotal, total, is_paid, raw_data")
        .eq("account_id", currentAccount.id)
        .eq("is_paid", true)
        .gte("order_date", `${startDate}T00:00:00`)
        .lte("order_date", `${endDate}T23:59:59`);

      if (ordersError) throw ordersError;

      // Build daily charts
      const revenueByDay: DailyChartPoint[] = [];
      const sessionsByDay: DailyChartPoint[] = [];
      const ordersByDay: DailyChartPoint[] = [];
      const productsByDay: DailyChartPoint[] = [];

      // Count products per day
      const productsByDayMap = new Map<string, number>();
      let cardPaymentValue = 0;
      let cardPaymentProfit = 0;

      (ordersData || []).forEach(order => {
        const dateStr = order.order_date.split("T")[0];
        const rawData = order.raw_data as any;
        const products = rawData?.produtos || rawData?.items || [];
        let productCount = 0;
        products.forEach((p: any) => {
          productCount += p.qtd || p.quantidade || p.quantity || 1;
        });
        productsByDayMap.set(dateStr, (productsByDayMap.get(dateStr) || 0) + productCount);

        // Check for card payment (Cartão de crédito, cartão, etc)
        const paymentType = (rawData?.pagamento?.tipo || rawData?.payment_method || "").toLowerCase();
        const isCard = paymentType.includes("cart") || 
                      paymentType.includes("credit") ||
                      paymentType.includes("crédito") ||
                      paymentType.includes("credito");
        if (isCard) {
          // Valor Faturado Cartão = soma das vendas aprovadas com cartão (total)
          cardPaymentValue += order.total || 0;
          // Lucro Produtos Cartão = soma do subtotal (valor dos produtos) dessas compras
          cardPaymentProfit += order.subtotal || 0;
        }
      });

      for (let day = 1; day <= currentDay; day++) {
        const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const existing = kpiData?.find((d) => d.date === dateStr);
        const label = format(parseISO(dateStr), "dd/MM", { locale: ptBR });

        revenueByDay.push({ date: dateStr, label, value: existing?.revenue || 0 });
        sessionsByDay.push({ date: dateStr, label, value: existing?.sessions || 0 });
        ordersByDay.push({ date: dateStr, label, value: existing?.orders_paid || 0 });
        productsByDay.push({ date: dateStr, label, value: productsByDayMap.get(dateStr) || 0 });
      }

      return { 
        revenueByDay, 
        sessionsByDay, 
        ordersByDay, 
        productsByDay,
        cardPaymentValue,
        cardPaymentProfit
      };
    },
    enabled: !!currentAccount?.id,
  });
}
