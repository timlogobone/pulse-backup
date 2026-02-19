import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { getStartOfDayInSaoPaulo, getEndOfDayInSaoPaulo } from "@/lib/timezone";
import { fetchAllRows } from "@/lib/fetchAllRows";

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

export function useProductAnalysis(startDate: Date, endDate: Date) {
  const { currentAccount } = useApp();
  
  const startDateStr = getStartOfDayInSaoPaulo(startDate);
  const endDateStr = getEndOfDayInSaoPaulo(endDate);
  const beforeStartDateStr = getStartOfDayInSaoPaulo(startDate);

  return useQuery({
    queryKey: ["product-analysis", currentAccount?.id, startDateStr, endDateStr],
    queryFn: async (): Promise<ProductAnalysisData> => {
      if (!currentAccount?.id) {
        return { topProducts: [], couponPerformance: [], acquisitionProducts: [], retentionProducts: [] };
      }

      // Get current period orders (paginated)
      const orders = await fetchAllRows(
        "ecommerce_orders",
        "subtotal, discount, raw_data, is_paid, customer_email",
        (q: any) => q.eq("account_id", currentAccount.id).eq("is_paid", true).gte("order_date", startDateStr).lte("order_date", endDateStr)
      );

      // Get historical customers (before the period) - paginated
      const historicalOrders = await fetchAllRows(
        "ecommerce_orders",
        "customer_email",
        (q: any) => q.eq("account_id", currentAccount.id).lt("order_date", beforeStartDateStr)
      );

      const returningEmails = new Set(
        historicalOrders
          .map((o: any) => o.customer_email?.toLowerCase())
          .filter(Boolean)
      );

      // Aggregate products
      const productMap = new Map<string, { quantity: number; totalValue: number }>();
      const acquisitionProductMap = new Map<string, { quantity: number; totalValue: number }>();
      const retentionProductMap = new Map<string, { quantity: number; totalValue: number }>();
      const couponMap = new Map<string, { ordersCount: number; customers: Set<string>; totalDiscount: number; totalRevenue: number }>();

      orders.forEach((order: any) => {
        const rawData = order.raw_data as any;
        const email = order.customer_email?.toLowerCase();
        const isReturning = email && returningEmails.has(email);
        
        // Extract products - Wbuy uses "produto" field, Magazord uses "_items"
        const products = rawData?.produtos || rawData?.items || rawData?._items || [];
        products.forEach((product: any) => {
          // Priority: produto (Wbuy) > nome > name > title
          const name = product.produto || product.nome || product.name || product.title || "Produto Desconhecido";
          // Convert to number explicitly since Wbuy stores as strings
          const qty = Number(product.qtd) || Number(product.quantidade) || Number(product.quantity) || 1;
          const price = Number(product.valor) || Number(product.preco) || Number(product.price) || 0;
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

        // Extract coupon - Wbuy uses cupom.cupom field, Bagy uses discounts[] array, Magazord uses _cupomCodigo
        const bagyDiscounts = rawData?.discounts || [];
        const bagyCoupon = Array.isArray(bagyDiscounts) ? bagyDiscounts.find((d: any) => d.type === "coupon" || d.code) : null;
        const couponCode = rawData?.cupom?.cupom || rawData?.cupom?.codigo || rawData?.coupon?.code || rawData?.coupon_code || rawData?._cupomCodigo || bagyCoupon?.code || bagyCoupon?.name;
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
