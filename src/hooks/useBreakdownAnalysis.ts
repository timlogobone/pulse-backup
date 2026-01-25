import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { getDaysInMonth } from "date-fns";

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

export function useBreakdownAnalysis(year: number, month: number) {
  const { currentAccount } = useApp();
  
  const today = new Date();
  const currentDay = today.getFullYear() === year && today.getMonth() + 1 === month
    ? today.getDate()
    : getDaysInMonth(new Date(year, month - 1));

  const startDate = `${year}-${String(month).padStart(2, "0")}-01T00:00:00`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(currentDay).padStart(2, "0")}T23:59:59`;

  return useQuery({
    queryKey: ["breakdown-analysis", currentAccount?.id, year, month, currentDay],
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
        .gte("order_date", startDate)
        .lte("order_date", endDate);

      if (error) throw error;

      // Aggregate by state
      const stateMap = new Map<string, number>();
      const paymentMap = new Map<string, number>();
      const sourceMap = new Map<string, number>();

      (orders || []).forEach(order => {
        const value = order.subtotal || 0;
        const rawData = order.raw_data as any;

        // Extract state from raw_data.cliente.uf
        let state = "Outros";
        if (rawData?.cliente?.uf) {
          state = rawData.cliente.uf;
        } else if (rawData?.shipping_address?.state) {
          state = rawData.shipping_address.state;
        }
        stateMap.set(state, (stateMap.get(state) || 0) + value);

        // Extract payment method from raw_data.pagamento.tipo
        let payment = "Outros";
        if (rawData?.pagamento?.tipo) {
          payment = rawData.pagamento.tipo;
        } else if (rawData?.payment_method) {
          payment = rawData.payment_method;
        }
        paymentMap.set(payment, (paymentMap.get(payment) || 0) + value);

        // Extract category from produtos[].site_category
        const produtos = rawData?.produtos || [];
        produtos.forEach((produto: any) => {
          const category = produto.site_category || produto.categoria || "Sem categoria";
          const productValue = (produto.valor || 0) * (produto.qtd || 1);
          sourceMap.set(category, (sourceMap.get(category) || 0) + productValue);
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
