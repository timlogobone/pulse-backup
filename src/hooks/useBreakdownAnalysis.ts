import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { getStartOfDayInSaoPaulo, getEndOfDayInSaoPaulo } from "@/lib/timezone";
import { extractState, extractPaymentMethod, extractProducts } from "@/lib/orderDataExtractor";

export interface BreakdownItem {
  name: string;
  value: number;
  percentage: number;
}

export interface BreakdownData {
  byState: BreakdownItem[];
  byPaymentMethod: BreakdownItem[];
  bySource: BreakdownItem[];
}

export function useBreakdownAnalysis(startDate: Date, endDate: Date) {
  const { currentAccount } = useApp();
  
  const startDateStr = getStartOfDayInSaoPaulo(startDate);
  const endDateStr = getEndOfDayInSaoPaulo(endDate);

  return useQuery({
    queryKey: ["breakdown-analysis", currentAccount?.id, startDateStr, endDateStr],
    queryFn: async (): Promise<BreakdownData> => {
      if (!currentAccount?.id) {
        return { byState: [], byPaymentMethod: [], bySource: [] };
      }

      // Get all orders with raw_data
      const { data: orders, error } = await supabase
        .from("ecommerce_orders")
        .select("subtotal, raw_data, is_paid")
        .eq("account_id", currentAccount.id)
        .eq("is_paid", true)
        .gte("order_date", startDateStr)
        .lte("order_date", endDateStr);

      if (error) throw error;

      // Aggregate by state
      const stateMap = new Map<string, number>();
      const paymentMap = new Map<string, number>();
      const sourceMap = new Map<string, number>();

      (orders || []).forEach(order => {
        const value = order.subtotal || 0;
        const rawData = order.raw_data as any;

        // Extract state (supports Wbuy, Bagy, and generic formats)
        const state = extractState(rawData);
        stateMap.set(state, (stateMap.get(state) || 0) + value);

        // Extract payment method (supports Wbuy, Bagy, and generic formats)
        const payment = extractPaymentMethod(rawData);
        paymentMap.set(payment, (paymentMap.get(payment) || 0) + value);

        // Extract category from products (supports Wbuy produtos[] and Bagy items[])
        const products = extractProducts(rawData);
        products.forEach(product => {
          const productValue = product.price * product.quantity;
          sourceMap.set(product.category, (sourceMap.get(product.category) || 0) + productValue);
        });
      });

      const mapToArray = (map: Map<string, number>): BreakdownItem[] => {
        const total = Array.from(map.values()).reduce((sum, v) => sum + v, 0);
        return Array.from(map.entries())
          .map(([name, value]) => ({
            name,
            value,
            percentage: total > 0 ? (value / total) * 100 : 0,
          }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 10); // Top 10
      };

      return {
        byState: mapToArray(stateMap),
        byPaymentMethod: mapToArray(paymentMap),
        bySource: mapToArray(sourceMap),
      };
    },
    enabled: !!currentAccount?.id,
  });
}
