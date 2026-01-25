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
  avgOrdersPerCustomer: number;
  totalDiscount: number;
  totalRevenue: number;
}

export interface ProductAnalysisData {
  topProducts: ProductItem[];
  couponPerformance: CouponItem[];
  acquisitionProducts: ProductItem[];
  retentionProducts: ProductItem[];
}

export function useProductAnalysis(year: number, month: number) {
  const { currentAccount } = useApp();
  
  const today = new Date();
  const currentDay = today.getFullYear() === year && today.getMonth() + 1 === month
    ? today.getDate()
    : getDaysInMonth(new Date(year, month - 1));

  const startDate = `${year}-${String(month).padStart(2, "0")}-01T00:00:00`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(currentDay).padStart(2, "0")}T23:59:59`;
  const beforeStartDate = `${year}-${String(month).padStart(2, "0")}-01T00:00:00`;

  return useQuery({
    queryKey: ["product-analysis", currentAccount?.id, year, month, currentDay],
    queryFn: async (): Promise<ProductAnalysisData> => {
      if (!currentAccount?.id) {
        return { topProducts: [], couponPerformance: [], acquisitionProducts: [], retentionProducts: [] };
      }

      // Get current period orders
      const { data: orders, error } = await supabase
        .from("ecommerce_orders")
        .select("subtotal, discount, raw_data, is_paid, customer_email")
        .eq("account_id", currentAccount.id)
        .eq("is_paid", true)
        .gte("order_date", startDate)
        .lte("order_date", endDate);

      if (error) throw error;

      // Get historical customers
      const { data: historicalOrders, error: historicalError } = await supabase
        .from("ecommerce_orders")
        .select("customer_email")
        .eq("account_id", currentAccount.id)
        .lt("order_date", beforeStartDate);

      if (historicalError) throw historicalError;

      const returningEmails = new Set(
        (historicalOrders || [])
          .map(o => o.customer_email?.toLowerCase())
          .filter(Boolean)
      );

      // Aggregate products
      const productMap = new Map<string, { quantity: number; totalValue: number }>();
      const acquisitionProductMap = new Map<string, { quantity: number; totalValue: number }>();
      const retentionProductMap = new Map<string, { quantity: number; totalValue: number }>();
      const couponMap = new Map<string, { ordersCount: number; customers: Set<string>; totalDiscount: number; totalRevenue: number }>();

      (orders || []).forEach(order => {
        const rawData = order.raw_data as any;
        const email = order.customer_email?.toLowerCase();
        const isReturning = email && returningEmails.has(email);
        
        // Extract products
        const products = rawData?.produtos || rawData?.items || [];
        products.forEach((product: any) => {
          const name = product.nome || product.name || product.title || "Produto Desconhecido";
          const qty = product.quantidade || product.quantity || 1;
          const price = product.preco || product.price || product.valor || 0;
          const totalPrice = qty * price;
          
          // All products
          const existing = productMap.get(name) || { quantity: 0, totalValue: 0 };
          productMap.set(name, {
            quantity: existing.quantity + qty,
            totalValue: existing.totalValue + totalPrice,
          });

          // Segmented products
          if (isReturning) {
            const retExisting = retentionProductMap.get(name) || { quantity: 0, totalValue: 0 };
            retentionProductMap.set(name, {
              quantity: retExisting.quantity + qty,
              totalValue: retExisting.totalValue + totalPrice,
            });
          } else {
            const acqExisting = acquisitionProductMap.get(name) || { quantity: 0, totalValue: 0 };
            acquisitionProductMap.set(name, {
              quantity: acqExisting.quantity + qty,
              totalValue: acqExisting.totalValue + totalPrice,
            });
          }
        });

        // Extract coupon
        const couponCode = rawData?.cupom?.codigo || rawData?.coupon?.code || rawData?.coupon_code;
        if (couponCode) {
          const existing = couponMap.get(couponCode) || { ordersCount: 0, customers: new Set(), totalDiscount: 0, totalRevenue: 0 };
          existing.ordersCount++;
          if (email) existing.customers.add(email);
          existing.totalDiscount += order.discount || 0;
          existing.totalRevenue += order.subtotal || 0;
          couponMap.set(couponCode, existing);
        }
      });

      const mapToProductArray = (map: Map<string, { quantity: number; totalValue: number }>): ProductItem[] => {
        return Array.from(map.entries())
          .map(([name, data]) => ({
            name,
            quantity: data.quantity,
            totalValue: data.totalValue,
            avgPrice: data.quantity > 0 ? data.totalValue / data.quantity : 0,
          }))
          .sort((a, b) => b.totalValue - a.totalValue)
          .slice(0, 20);
      };

      const topProducts = mapToProductArray(productMap);
      const acquisitionProducts = mapToProductArray(acquisitionProductMap);
      const retentionProducts = mapToProductArray(retentionProductMap);

      const couponPerformance: CouponItem[] = Array.from(couponMap.entries())
        .map(([code, data]) => ({
          code,
          ordersCount: data.ordersCount,
          avgOrdersPerCustomer: data.customers.size > 0 ? data.ordersCount / data.customers.size : 0,
          totalDiscount: data.totalDiscount,
          totalRevenue: data.totalRevenue,
        }))
        .sort((a, b) => b.totalRevenue - a.totalRevenue)
        .slice(0, 10);

      return { topProducts, couponPerformance, acquisitionProducts, retentionProducts };
    },
    enabled: !!currentAccount?.id,
  });
}
