import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { getDaysInMonth } from "date-fns";

export interface ProductItem {
  name: string;
  quantity: number;
  totalValue: number;
  avgPrice: number;
}

export interface CouponItem {
  code: string;
  ordersCount: number;
  totalDiscount: number;
  totalRevenue: number;
}

export interface ProductAnalysisData {
  topProducts: ProductItem[];
  couponPerformance: CouponItem[];
}

export function useProductAnalysis(year: number, month: number) {
  const { currentAccount } = useApp();
  
  const today = new Date();
  const currentDay = today.getFullYear() === year && today.getMonth() + 1 === month
    ? today.getDate()
    : getDaysInMonth(new Date(year, month - 1));

  const startDate = `${year}-${String(month).padStart(2, "0")}-01T00:00:00`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(currentDay).padStart(2, "0")}T23:59:59`;

  return useQuery({
    queryKey: ["product-analysis", currentAccount?.id, year, month, currentDay],
    queryFn: async (): Promise<ProductAnalysisData> => {
      if (!currentAccount?.id) {
        return { topProducts: [], couponPerformance: [] };
      }

      const { data: orders, error } = await supabase
        .from("ecommerce_orders")
        .select("subtotal, discount, raw_data, is_paid")
        .eq("account_id", currentAccount.id)
        .eq("is_paid", true)
        .gte("order_date", startDate)
        .lte("order_date", endDate);

      if (error) throw error;

      // Aggregate products
      const productMap = new Map<string, { quantity: number; totalValue: number }>();
      const couponMap = new Map<string, { ordersCount: number; totalDiscount: number; totalRevenue: number }>();

      (orders || []).forEach(order => {
        const rawData = order.raw_data as any;
        
        // Extract products
        const products = rawData?.produtos || rawData?.items || [];
        products.forEach((product: any) => {
          const name = product.nome || product.name || product.title || "Produto Desconhecido";
          const qty = product.quantidade || product.quantity || 1;
          const price = product.preco || product.price || product.valor || 0;
          const totalPrice = qty * price;
          
          const existing = productMap.get(name) || { quantity: 0, totalValue: 0 };
          productMap.set(name, {
            quantity: existing.quantity + qty,
            totalValue: existing.totalValue + totalPrice,
          });
        });

        // Extract coupon
        const couponCode = rawData?.cupom?.codigo || rawData?.coupon?.code || rawData?.coupon_code;
        if (couponCode) {
          const existing = couponMap.get(couponCode) || { ordersCount: 0, totalDiscount: 0, totalRevenue: 0 };
          couponMap.set(couponCode, {
            ordersCount: existing.ordersCount + 1,
            totalDiscount: existing.totalDiscount + (order.discount || 0),
            totalRevenue: existing.totalRevenue + (order.subtotal || 0),
          });
        }
      });

      const topProducts: ProductItem[] = Array.from(productMap.entries())
        .map(([name, data]) => ({
          name,
          quantity: data.quantity,
          totalValue: data.totalValue,
          avgPrice: data.quantity > 0 ? data.totalValue / data.quantity : 0,
        }))
        .sort((a, b) => b.totalValue - a.totalValue)
        .slice(0, 20);

      const couponPerformance: CouponItem[] = Array.from(couponMap.entries())
        .map(([code, data]) => ({
          code,
          ordersCount: data.ordersCount,
          totalDiscount: data.totalDiscount,
          totalRevenue: data.totalRevenue,
        }))
        .sort((a, b) => b.totalRevenue - a.totalRevenue)
        .slice(0, 10);

      return { topProducts, couponPerformance };
    },
    enabled: !!currentAccount?.id,
  });
}
