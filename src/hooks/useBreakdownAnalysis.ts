import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { getStartOfDayInSaoPaulo, getEndOfDayInSaoPaulo } from "@/lib/timezone";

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
          const qty = Number(produto.qtd) || Number(produto.quantidade) || 1;
          const valor = Number(produto.valor) || Number(produto.preco) || 0;
          const productValue = valor * qty;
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
