/**
 * Utility to extract normalized data from ecommerce_orders.raw_data
 * regardless of provider (Wbuy, Bagy, Magazord, etc.)
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RawData = any;

export interface ExtractedProduct {
  name: string;
  sku: string;
  category: string;
  quantity: number;
  price: number;
  total: number;
}

export interface ExtractedOrderData {
  state: string;
  city: string;
  paymentMethod: string;
  paymentInstallments: number;
  products: ExtractedProduct[];
  hasCoupon: boolean;
  couponCode: string;
  customerName: string;
  customerEmail: string;
}

/**
 * Extract state from raw_data across all supported providers
 */
export function extractState(rawData: RawData): string {
  if (!rawData) return "Outros";
  // Magazord enriched: _enderecoUf
  if (rawData?._enderecoUf) return rawData._enderecoUf;
  // Wbuy: cliente.uf or endereco.uf
  if (rawData?.cliente?.uf) return rawData.cliente.uf;
  if (rawData?.endereco?.uf) return rawData.endereco.uf;
  // Bagy: address.state
  if (rawData?.address?.state) return rawData.address.state;
  // Magazord fallback: enderecoEntrega
  if (rawData?.enderecoEntrega?.uf) return rawData.enderecoEntrega.uf;
  // Generic fallbacks
  if (rawData?.shipping_address?.state) return rawData.shipping_address.state;
  if (rawData?.customer?.address?.state) return rawData.customer.address.state;
  return "Outros";
}

/**
 * Extract city from raw_data across all supported providers
 */
export function extractCity(rawData: RawData): string {
  if (!rawData) return "Outros";
  // Magazord enriched: _enderecoCidade
  if (rawData?._enderecoCidade) return rawData._enderecoCidade;
  // Magazord detail: cidadeNome at top level
  if (rawData?.cidadeNome) return rawData.cidadeNome;
  // Wbuy: cliente.cidade
  if (rawData?.cliente?.cidade) return rawData.cliente.cidade;
  if (rawData?.endereco?.cidade) return rawData.endereco.cidade;
  // Bagy: address.city
  if (rawData?.address?.city) return rawData.address.city;
  // Magazord fallback: enderecoEntrega
  if (rawData?.enderecoEntrega?.cidade) return rawData.enderecoEntrega.cidade;
  // Generic fallbacks
  if (rawData?.shipping_address?.city) return rawData.shipping_address.city;
  if (rawData?.customer?.address?.city) return rawData.customer.address.city;
  return "Outros";
}

/**
 * Extract payment method from raw_data across all supported providers
 */
export function extractPaymentMethod(rawData: RawData): string {
  if (!rawData) return "Outros";
  // Wbuy: pagamento.tipo
  if (rawData?.pagamento?.tipo) return rawData.pagamento.tipo;
  // Bagy: payment.name or payment.method
  if (rawData?.payment?.name) return rawData.payment.name;
  if (rawData?.payment?.method) return rawData.payment.method;
  // Magazord: formaPagamentoNome (e.g. "Cartão - Visa" → "Cartão")
  if (rawData?.formaPagamentoNome) {
    const name = String(rawData.formaPagamentoNome);
    // Normalize "Cartão - Visa" → "Cartão de Crédito"
    if (/cart[aã]o/i.test(name)) return "Cartão de Crédito";
    return name;
  }
  // Generic fallbacks
  if (rawData?.payment_method) return rawData.payment_method;
  return "Outros";
}

/**
 * Extract payment installments from raw_data
 */
export function extractInstallments(rawData: RawData): number {
  if (!rawData) return 1;
  // Wbuy: pagamento.parcelas
  if (rawData?.pagamento?.parcelas) return Number(rawData.pagamento.parcelas) || 1;
  // Bagy: payment.parcels
  if (rawData?.payment?.parcels) return Number(rawData.payment.parcels) || 1;
  // Magazord: condicaoPagamentoNome (e.g. "6 Vezes" → 6, "À Vista" → 1)
  if (rawData?.condicaoPagamentoNome) {
    const cond = String(rawData.condicaoPagamentoNome).toLowerCase();
    if (cond.includes("vista")) return 1;
    const match = cond.match(/(\d+)/);
    if (match) return Number(match[1]) || 1;
  }
  // Generic
  if (rawData?.installments) return Number(rawData.installments) || 1;
  return 1;
}

/**
 * Check if payment method is card-based
 */
export function isCardPayment(rawData: RawData): boolean {
  const method = extractPaymentMethod(rawData).toLowerCase();
  return /cart[aã]o|credit|cr[eé]dito|card/i.test(method);
}

/**
 * Extract products array from raw_data across all supported providers
 */
export function extractProducts(rawData: RawData): ExtractedProduct[] {
  if (!rawData) return [];
  
  // Magazord enriched: _items (from order detail endpoint)
  const items = rawData?._items || rawData?.produtos || rawData?.items || rawData?.products || rawData?.itens || [];
  if (!Array.isArray(items)) return [];
  
  return items.map((p: RawData) => ({
    name: String(p.produtoNome || p.produto || p.nome || p.name || p.title || p.descricao || ""),
    sku: String(p.produtoCodigo || p.sku || p.reference || p.codigo || p.code || ""),
    category: String(p.categoriaNome || p.categoria || p.site_category || p.item_category || p.category || "Sem categoria"),
    quantity: Number(p.quantidade || p.qtd || p.quantity || 1),
    price: Number(p.valorUnitario || p.valor || p.preco || p.price || 0),
    total: Number(p.valorTotal || p.total || p.valor_total || 0),
  }));
}

/**
 * Get total product count from raw_data
 */
export function extractProductCount(rawData: RawData): number {
  const products = extractProducts(rawData);
  if (products.length === 0) return 1; // At least 1 product per order
  return products.reduce((sum, p) => sum + (p.quantity || 1), 0);
}

/**
 * Check if order has a coupon from raw_data
 */
export function extractCouponInfo(rawData: RawData): { hasCoupon: boolean; code: string } {
  if (!rawData) return { hasCoupon: false, code: "" };
  
  // Magazord enriched: _hasCoupon flag (includes valorDesconto > 0)
  if (rawData?._hasCoupon) {
    return { hasCoupon: true, code: String(rawData._cupomCodigo || "") };
  }
  if (rawData?._cupomCodigo) {
    return { hasCoupon: true, code: String(rawData._cupomCodigo) };
  }

  // Magazord: cupomDescontoNome, cupomDesconto (from detail)
  if (rawData?.cupomDescontoNome) {
    return { hasCoupon: true, code: String(rawData.cupomDescontoNome) };
  }
  
  // Magazord: valorDesconto > 0 counts as "com cupom" (matches Magazord dashboard)
  if (Number(rawData?.valorDesconto || 0) > 0) {
    return { hasCoupon: true, code: String(rawData?.cupomDescontoNome || rawData?.cupomDesconto || "") };
  }
  
  // Wbuy: cupom.cupom or cupom.codigo
  const cupom = rawData?.cupom;
  if (cupom) {
    const code = cupom?.cupom || cupom?.codigo || cupom?.code || "";
    if (code) return { hasCoupon: true, code: String(code) };
  }
  
  // Bagy: discounts[] array with type=coupon
  const discounts = rawData?.discounts;
  if (Array.isArray(discounts) && discounts.length > 0) {
    const couponDiscount = discounts.find(
      (d: RawData) => d.type === "coupon" || d.code || d.coupon_code
    );
    if (couponDiscount) {
      return { 
        hasCoupon: true, 
        code: String(couponDiscount.code || couponDiscount.name || couponDiscount.coupon_code || "") 
      };
    }
  }
  
  // Generic
  if (rawData?.coupon_code || rawData?.codigo_cupom || rawData?.coupon) {
    return { 
      hasCoupon: true, 
      code: String(rawData.coupon_code || rawData.codigo_cupom || rawData.coupon || "") 
    };
  }
  
  return { hasCoupon: false, code: "" };
}

/**
 * Extract all normalized order data at once
 */
export function extractOrderData(rawData: RawData): ExtractedOrderData {
  const couponInfo = extractCouponInfo(rawData);
  return {
    state: extractState(rawData),
    city: extractCity(rawData),
    paymentMethod: extractPaymentMethod(rawData),
    paymentInstallments: extractInstallments(rawData),
    products: extractProducts(rawData),
    hasCoupon: couponInfo.hasCoupon,
    couponCode: couponInfo.code,
    customerName: String(rawData?.cliente?.nome || rawData?.customer?.name || rawData?.pessoaNome || ""),
    customerEmail: String(rawData?.cliente?.email || rawData?.customer?.email || rawData?.pessoaEmail || ""),
  };
}
