import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { subMonths, startOfMonth, endOfMonth } from "date-fns";

export interface OrdersByValueRange {
  range: string;
  minValue: number;
  maxValue: number | null;
  count: number;
  total: number;
  percentOfTotal: number;
}

export function useOrdersByValueRange(minValue: number) {
  const { currentAccount } = useApp();
  const accountId = currentAccount?.id;

  return useQuery({
    queryKey: ["orders-by-value-range", accountId, minValue],
    queryFn: async (): Promise<OrdersByValueRange[]> => {
      if (!accountId) return [];

      // Calculate 12 months range
      const today = new Date();
      const startDate = startOfMonth(subMonths(today, 11));
      const endDate = endOfMonth(today);

      // Fetch all orders in the period
      const { data, error } = await supabase
        .from("ecommerce_orders")
        .select("total, is_paid")
        .eq("account_id", accountId)
        .gte("order_date", startDate.toISOString())
        .lte("order_date", endDate.toISOString())
        .eq("is_paid", true);

      if (error) {
        console.error("Error fetching orders by value:", error);
        throw error;
      }

      if (!data || data.length === 0) return [];

      // Define value ranges based on minValue
      const ranges = [
        { min: minValue, max: minValue + 500, label: `R$ ${minValue.toLocaleString('pt-BR')} - R$ ${(minValue + 500).toLocaleString('pt-BR')}` },
        { min: minValue + 500, max: minValue + 1000, label: `R$ ${(minValue + 500).toLocaleString('pt-BR')} - R$ ${(minValue + 1000).toLocaleString('pt-BR')}` },
        { min: minValue + 1000, max: minValue + 2000, label: `R$ ${(minValue + 1000).toLocaleString('pt-BR')} - R$ ${(minValue + 2000).toLocaleString('pt-BR')}` },
        { min: minValue + 2000, max: minValue + 5000, label: `R$ ${(minValue + 2000).toLocaleString('pt-BR')} - R$ ${(minValue + 5000).toLocaleString('pt-BR')}` },
        { min: minValue + 5000, max: null, label: `Acima de R$ ${(minValue + 5000).toLocaleString('pt-BR')}` },
      ];

      const totalOrders = data.length;

      // Calculate counts for each range
      const result: OrdersByValueRange[] = ranges.map(({ min, max, label }) => {
        const ordersInRange = data.filter((order) => {
          const orderTotal = Number(order.total) || 0;
          if (max === null) {
            return orderTotal >= min;
          }
          return orderTotal >= min && orderTotal < max;
        });

        const count = ordersInRange.length;
        const total = ordersInRange.reduce((sum, order) => sum + (Number(order.total) || 0), 0);

        return {
          range: label,
          minValue: min,
          maxValue: max,
          count,
          total,
          percentOfTotal: totalOrders > 0 ? (count / totalOrders) * 100 : 0,
        };
      });

      // Add summary row for "Acima de minValue" (total above threshold)
      const ordersAboveMin = data.filter((order) => (Number(order.total) || 0) >= minValue);
      const aboveMinTotal = ordersAboveMin.reduce((sum, order) => sum + (Number(order.total) || 0), 0);

      result.unshift({
        range: `Acima de R$ ${minValue.toLocaleString('pt-BR')}`,
        minValue: minValue,
        maxValue: null,
        count: ordersAboveMin.length,
        total: aboveMinTotal,
        percentOfTotal: totalOrders > 0 ? (ordersAboveMin.length / totalOrders) * 100 : 0,
      });

      return result;
    },
    enabled: !!accountId,
    staleTime: 5 * 60 * 1000,
  });
}
