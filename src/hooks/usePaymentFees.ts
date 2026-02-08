import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { startOfDay, endOfDay, subDays, startOfMonth, endOfMonth, subMonths, format } from "date-fns";
import { toZonedTime, formatInTimeZone } from "date-fns-tz";
import { DEFAULT_FEE_RATES, PaymentMethod, AbsorptionMode } from "@/lib/feesConstants";
import type { Json } from "@/integrations/supabase/types";

const TIMEZONE = "America/Sao_Paulo";
export type FeesPeriodOption = 
  | "last7days" 
  | "last14days" 
  | "last30days" 
  | "last60days" 
  | "last90days" 
  | "currentMonth" 
  | "lastMonth" 
  | "custom";

export interface FeesDateRange {
  from: Date;
  to: Date;
}

export function calculateFeesDateRange(period: FeesPeriodOption, customRange?: FeesDateRange): FeesDateRange {
  const now = new Date();
  
  switch (period) {
    case "last7days":
      return { from: startOfDay(subDays(now, 6)), to: endOfDay(now) };
    case "last14days":
      return { from: startOfDay(subDays(now, 13)), to: endOfDay(now) };
    case "last30days":
      return { from: startOfDay(subDays(now, 29)), to: endOfDay(now) };
    case "last60days":
      return { from: startOfDay(subDays(now, 59)), to: endOfDay(now) };
    case "last90days":
      return { from: startOfDay(subDays(now, 89)), to: endOfDay(now) };
    case "currentMonth":
      return { from: startOfMonth(now), to: endOfDay(now) };
    case "lastMonth":
      const lastMonth = subMonths(now, 1);
      return { from: startOfMonth(lastMonth), to: endOfMonth(lastMonth) };
    case "custom":
      if (customRange) {
        return { from: startOfDay(customRange.from), to: endOfDay(customRange.to) };
      }
      return { from: startOfDay(subDays(now, 29)), to: endOfDay(now) };
    default:
      return { from: startOfDay(subDays(now, 29)), to: endOfDay(now) };
  }
}

export interface FeeRule {
  id: string;
  account_id: string;
  payment_method: string;
  gateway: string | null;
  fixed_fee_cents: number;
  base_percent: number;
  installments_percent_json: Record<string, number>;
  absorption_mode: string;
  hybrid_rule_json: Record<string, unknown>;
  customer_surcharge_percent: number;  // % charged to customer for installments
  is_active: boolean;
}

export interface PaymentSummary {
  method: PaymentMethod;
  methodLabel: string;
  gateway: string;
  ordersCount: number;
  revenue: number;
  transactionValue: number;  // Base para cálculo de taxa (subtotal+frete para PIX, total para cartão)
  feesEstimated: number;
  feesPct: number;
  shareOrders: number;
  shareRevenue: number;
  avgTicket: number;
  customerPaidInterest: number;
}

export interface InstallmentSummary {
  installments: number;
  ordersCount: number;
  revenue: number;
  feesEstimated: number;
  feesPct: number;
  customerPaidInterest: number;
  avgTicket: number;
  profitLoss: number;           // Margem: Juros Cliente - Taxa Gateway
  absorptionMode: string;       // Quem absorve esta parcela
}

export interface FeesTotals {
  revenueTotal: number;
  transactionTotal: number;       // Valor total transacionado (base para taxa)
  revenueSource: 'products' | 'total'; // Fonte de receita configurada
  ordersTotal: number;
  feesTotal: number;
  feesPctOfRevenue: number;
  merchantPaidFees: number;
  customerPaidFees: number;
  feePerOrderAvg: number;
  installmentProfitLoss: number;  // Margem total: Juros - Taxas Gateway
}

export interface DailyFees {
  date: string;
  revenue: number;
  fees: number;
  feesPct: number;
  ordersCount: number;
}

export function usePaymentFeeRules() {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["payment-fee-rules", currentAccount?.id],
    queryFn: async () => {
      if (!currentAccount?.id) return [];
      
      const { data, error } = await supabase
        .from("payment_fee_rules")
        .select("*")
        .eq("account_id", currentAccount.id)
        .eq("is_active", true);

      if (error) throw error;
      return (data || []) as FeeRule[];
    },
    enabled: !!currentAccount?.id,
  });

  const upsertRule = useMutation({
    mutationFn: async (rule: Partial<FeeRule> & { payment_method: string }) => {
      if (!currentAccount?.id) throw new Error("No account selected");

      // First try to find existing rule
      const { data: existing } = await supabase
        .from("payment_fee_rules")
        .select("id")
        .eq("account_id", currentAccount.id)
        .eq("payment_method", rule.payment_method)
        .eq("gateway", rule.gateway || '')
        .maybeSingle();

      const ruleData = {
        account_id: currentAccount.id,
        payment_method: rule.payment_method,
        gateway: rule.gateway || null,
        fixed_fee_cents: rule.fixed_fee_cents || 0,
        base_percent: rule.base_percent || 0,
        installments_percent_json: (rule.installments_percent_json || {}) as Json,
        absorption_mode: (rule.absorption_mode || 'merchant_absorbs') as 'customer_pays' | 'merchant_absorbs' | 'hybrid',
        hybrid_rule_json: (rule.hybrid_rule_json || {}) as Json,
        customer_surcharge_percent: rule.customer_surcharge_percent ?? 0,
        is_active: true,
      };

      let result;

      if (existing?.id) {
        // Update existing
        result = await supabase
          .from("payment_fee_rules")
          .update(ruleData)
          .eq("id", existing.id)
          .select()
          .single();
      } else {
        // Insert new
        result = await supabase
          .from("payment_fee_rules")
          .insert(ruleData)
          .select()
          .single();
      }

      if (result.error) throw result.error;
      return result.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payment-fee-rules", currentAccount?.id] });
    },
  });

  return {
    rules: query.data || [],
    isLoading: query.isLoading,
    error: query.error,
    upsertRule,
  };
}

// Get fee rate for a specific payment
function getFeeRate(
  rules: FeeRule[],
  method: string,
  gateway: string,
  installments: number
): number {
  // Try to find a specific rule for this gateway
  let rule = rules.find(r => 
    r.payment_method === method && 
    r.gateway === gateway && 
    r.is_active
  );

  // Fallback to default rule for method
  if (!rule) {
    rule = rules.find(r => 
      r.payment_method === method && 
      !r.gateway && 
      r.is_active
    );
  }

  // If we have a rule, calculate the rate
  if (rule) {
    const installmentRate = rule.installments_percent_json?.[String(installments)];
    if (installmentRate !== undefined) {
      return installmentRate;
    }
    return rule.base_percent;
  }

  // Fallback to default rates
  const methodKey = method as keyof typeof DEFAULT_FEE_RATES;
  const defaults = DEFAULT_FEE_RATES[methodKey];
  if (defaults) {
    const gatewayRates = defaults[gateway] || defaults['default'];
    if (gatewayRates) {
      const installmentRate = gatewayRates.installments[installments];
      if (installmentRate !== undefined) {
        return installmentRate;
      }
      return gatewayRates.base;
    }
  }

  // Ultimate fallback
  return method === 'pix' ? 0.99 : 4.49;
}

export function usePaymentFees(dateRange: FeesDateRange) {
  const { currentAccount } = useApp();
  const { rules } = usePaymentFeeRules();

  // Normalize dates to local timezone for proper day boundary queries
  const fromNormalized = startOfDay(toZonedTime(dateRange.from, TIMEZONE));
  const toNormalized = endOfDay(toZonedTime(dateRange.to, TIMEZONE));

  // Format as ISO strings with proper timezone handling for Supabase query
  const fromIso = formatInTimeZone(fromNormalized, TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss");
  const toIso = formatInTimeZone(toNormalized, TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss");

  return useQuery({
    queryKey: ["payment-fees", currentAccount?.id, fromIso, toIso],
    queryFn: async () => {
      if (!currentAccount?.id) {
        return {
          totals: { 
            revenueTotal: 0, 
            transactionTotal: 0,
            revenueSource: 'total' as const,
            ordersTotal: 0, 
            feesTotal: 0, 
            feesPctOfRevenue: 0, 
            merchantPaidFees: 0, 
            customerPaidFees: 0, 
            feePerOrderAvg: 0,
            installmentProfitLoss: 0,
          },
          byPaymentMethod: [],
          byInstallments: [],
          dailyFees: [],
        };
      }

      // Fetch revenue_source setting from integration
      const { data: integration } = await supabase
        .from("account_integrations")
        .select("settings")
        .eq("account_id", currentAccount.id)
        .eq("provider", "wbuy")
        .maybeSingle();

      const integrationSettings = integration?.settings as { revenue_source?: string } | null;
      const revenueSource = (integrationSettings?.revenue_source || 'total') as 'products' | 'total';

      // Query all PAID orders - gateway fees are charged on payment, not on shipping
      // This ensures all orders that generated payment fees are included (regardless of fulfillment status)
      const { data: orders, error } = await supabase
        .from("ecommerce_orders")
        .select("id, order_date, is_paid, status, subtotal, total, raw_data")
        .eq("account_id", currentAccount.id)
        .eq("is_paid", true)
        .gte("order_date", fromIso)
        .lte("order_date", toIso);

      if (error) throw error;

      // Use all paid orders (no status filter - fees are charged on payment)
      const paidOrders = orders || [];

      // Aggregate by payment method
      const byMethod: Record<string, PaymentSummary> = {};
      const byInstallments: Record<number, InstallmentSummary> = {};
      const byDate: Record<string, DailyFees> = {};

      let totalRevenue = 0;
      let totalTransactionValue = 0;  // Base para cálculo de taxa
      let totalOrders = 0;
      let totalFees = 0;
      let totalCustomerPaid = 0;

      for (const order of paidOrders) {
        const rawData = order.raw_data as Record<string, unknown> | null;
        if (!rawData) continue;

        const pagamento = rawData.pagamento as Record<string, unknown> | null;
        const valorTotal = rawData.valor_total as Record<string, unknown> | null;

        if (!pagamento || !valorTotal) continue;

        const method = (pagamento.tipo_interno as string) || 'other';
        const gateway = (pagamento.servico as string) || 'default';
        const installments = Number(pagamento.parcelas) || 1;
        const total = Number(valorTotal.total) || 0;
        const subtotal = Number(valorTotal.subtotal) || 0;
        const frete = Number(valorTotal.frete) || 0;
        const acrescimo = Number(valorTotal.acrescimo) || 0; // Customer paid interest

        const orderDate = format(new Date(order.order_date), 'yyyy-MM-dd');

        // FASE 4: Base correta para cálculo de taxa
        // PIX: subtotal + frete (lojista absorve, não cobra acréscimo)
        // Cartão: total (já inclui subtotal + frete + acréscimo)
        const transactionValue = method === 'pix' 
          ? subtotal + frete  
          : total;            

        // Calculate estimated fee on TRANSACTION VALUE (what gateway charges)
        const feeRate = getFeeRate(rules, method, gateway, installments);
        const feeEstimated = (transactionValue * feeRate) / 100;

        totalRevenue += subtotal;
        totalTransactionValue += transactionValue;
        totalOrders++;
        totalFees += feeEstimated;
        totalCustomerPaid += acrescimo;

        // Aggregate by method + gateway
        const methodKey = `${method}|${gateway}`;
        if (!byMethod[methodKey]) {
          byMethod[methodKey] = {
            method: method as PaymentMethod,
            methodLabel: method === 'pix' ? 'PIX' : method === 'credit_card' ? 'Cartão' : method === 'boleto' ? 'Boleto' : 'Outros',
            gateway,
            ordersCount: 0,
            revenue: 0,
            transactionValue: 0,
            feesEstimated: 0,
            feesPct: 0,
            shareOrders: 0,
            shareRevenue: 0,
            avgTicket: 0,
            customerPaidInterest: 0,
          };
        }
        byMethod[methodKey].ordersCount++;
        byMethod[methodKey].revenue += subtotal;
        byMethod[methodKey].transactionValue += transactionValue;
        byMethod[methodKey].feesEstimated += feeEstimated;
        byMethod[methodKey].customerPaidInterest += acrescimo;

        // Aggregate by installments (only for credit card)
        if (method === 'credit_card') {
          // Find card rule to determine absorption mode
          const cardRule = rules.find(r => r.payment_method === 'credit_card' && r.is_active);
          const absorptionMode = cardRule?.absorption_mode || 'merchant_absorbs';
          const merchantUntil = absorptionMode === 'hybrid' 
            ? ((cardRule?.hybrid_rule_json as { merchant_until?: number })?.merchant_until || 3)
            : (absorptionMode === 'merchant_absorbs' ? 12 : 0);
          
          const installmentAbsorption = installments <= merchantUntil ? 'merchant_absorbs' : 'customer_pays';
          
          if (!byInstallments[installments]) {
            byInstallments[installments] = {
              installments,
              ordersCount: 0,
              revenue: 0,
              feesEstimated: 0,
              feesPct: 0,
              customerPaidInterest: 0,
              avgTicket: 0,
              profitLoss: 0,
              absorptionMode: installmentAbsorption,
            };
          }
          byInstallments[installments].ordersCount++;
          byInstallments[installments].revenue += subtotal;
          byInstallments[installments].feesEstimated += feeEstimated;
          byInstallments[installments].customerPaidInterest += acrescimo;
          // Calculate profit/loss: what customer paid vs what gateway charges
          byInstallments[installments].profitLoss += (acrescimo - feeEstimated);
        }

        // Aggregate by date
        if (!byDate[orderDate]) {
          byDate[orderDate] = {
            date: orderDate,
            revenue: 0,
            fees: 0,
            feesPct: 0,
            ordersCount: 0,
          };
        }
        byDate[orderDate].revenue += subtotal;
        byDate[orderDate].fees += feeEstimated;
        byDate[orderDate].ordersCount++;
      }

      // Calculate percentages and shares
      const byPaymentMethod = Object.values(byMethod).map(item => ({
        ...item,
        feesPct: item.revenue > 0 ? (item.feesEstimated / item.revenue) * 100 : 0,
        shareOrders: totalOrders > 0 ? (item.ordersCount / totalOrders) * 100 : 0,
        shareRevenue: totalRevenue > 0 ? (item.revenue / totalRevenue) * 100 : 0,
        avgTicket: item.ordersCount > 0 ? item.revenue / item.ordersCount : 0,
      })).sort((a, b) => b.revenue - a.revenue);

      const byInstallmentsArray: InstallmentSummary[] = Object.values(byInstallments).map(item => ({
        ...item,
        feesPct: item.revenue > 0 ? (item.feesEstimated / item.revenue) * 100 : 0,
        avgTicket: item.ordersCount > 0 ? item.revenue / item.ordersCount : 0,
      })).sort((a, b) => a.installments - b.installments);

      const dailyFees = Object.values(byDate).map(item => ({
        ...item,
        feesPct: item.revenue > 0 ? (item.fees / item.revenue) * 100 : 0,
      })).sort((a, b) => a.date.localeCompare(b.date));

      // Calculate total installment profit/loss
      const installmentProfitLoss = byInstallmentsArray.reduce((sum, i) => sum + i.profitLoss, 0);

      const totals: FeesTotals = {
        revenueTotal: totalRevenue,
        transactionTotal: totalTransactionValue,  // Base para taxa (subtotal+frete ou total)
        revenueSource,
        ordersTotal: totalOrders,
        feesTotal: totalFees,
        feesPctOfRevenue: totalRevenue > 0 ? (totalFees / totalRevenue) * 100 : 0,
        merchantPaidFees: totalFees, // All fees are merchant-paid based on absorption_mode config
        customerPaidFees: totalCustomerPaid, // Interest passed to customer (acrescimo)
        feePerOrderAvg: totalOrders > 0 ? totalFees / totalOrders : 0,
        installmentProfitLoss,
      };

      return {
        totals,
        byPaymentMethod,
        byInstallments: byInstallmentsArray,
        dailyFees,
      };
    },
    enabled: !!currentAccount?.id,
  });
}

// ==========================================
// SIMULADOR PIX COM DESCONTO (Estratégico)
// ==========================================

export interface PixDiscountScenario {
  discountPct: number;
  migrationPP: number;
  projectedPixShare: number;
  taxSavings: number;
  discountCost: number;
  netResult: number;
}

export interface PixDiscountSimulation {
  // Dados atuais
  currentPixShare: number;
  currentCardShare: number;
  avgPixFeeRate: number;
  avgCardFeeRate: number;
  totalRevenue: number;
  currentPixRevenue: number;
  currentCardRevenue: number;
  
  // Simulação com desconto selecionado
  discountPct: number;
  elasticity: number;
  projectedPixShare: number;
  migrationPP: number;
  taxSavings: number;
  discountCost: number;
  netResult: number;
  breakEvenDiscount: number;
  
  // Cenários pré-calculados
  scenarios: PixDiscountScenario[];
}

export function usePixDiscountSimulator(
  currentData: { byPaymentMethod: PaymentSummary[] } | undefined,
  discountPct: number, // 0-15
  elasticity: number = 2 // pp de migração por 1% de desconto
): PixDiscountSimulation {
  const empty: PixDiscountSimulation = {
    currentPixShare: 0,
    currentCardShare: 0,
    avgPixFeeRate: 0.99,
    avgCardFeeRate: 4.49,
    totalRevenue: 0,
    currentPixRevenue: 0,
    currentCardRevenue: 0,
    discountPct,
    elasticity,
    projectedPixShare: 0,
    migrationPP: 0,
    taxSavings: 0,
    discountCost: 0,
    netResult: 0,
    breakEvenDiscount: 0,
    scenarios: [],
  };

  if (!currentData?.byPaymentMethod?.length) {
    return empty;
  }

  const { byPaymentMethod } = currentData;
  
  // Dados atuais
  const totalRevenue = byPaymentMethod.reduce((sum, m) => sum + m.revenue, 0);
  const currentPixData = byPaymentMethod.filter(m => m.method === 'pix');
  const currentCardData = byPaymentMethod.filter(m => m.method === 'credit_card');
  
  const currentPixRevenue = currentPixData.reduce((sum, m) => sum + m.revenue, 0);
  const currentCardRevenue = currentCardData.reduce((sum, m) => sum + m.revenue, 0);
  const currentPixShare = totalRevenue > 0 ? (currentPixRevenue / totalRevenue) * 100 : 0;
  const currentCardShare = totalRevenue > 0 ? (currentCardRevenue / totalRevenue) * 100 : 0;
  
  const currentPixFees = currentPixData.reduce((sum, m) => sum + m.feesEstimated, 0);
  const currentCardFees = currentCardData.reduce((sum, m) => sum + m.feesEstimated, 0);

  // Taxas médias
  const avgPixFeeRate = currentPixRevenue > 0 ? (currentPixFees / currentPixRevenue) * 100 : 0.99;
  const avgCardFeeRate = currentCardRevenue > 0 ? (currentCardFees / currentCardRevenue) * 100 : 4.49;

  // Função de cálculo de cenário
  const calculateScenario = (discount: number): PixDiscountScenario => {
    const migrationPP = discount * elasticity;
    const projectedPixShare = Math.min(currentPixShare + migrationPP, 100);
    
    // Receita que migra do cartão para PIX
    const revenueToMigrate = totalRevenue * (migrationPP / 100);
    
    // Economia de taxa na receita migrada (cartão → PIX)
    const taxSavings = revenueToMigrate * ((avgCardFeeRate - avgPixFeeRate) / 100);
    
    // Custo do desconto sobre a receita PIX projetada
    const projectedPixRevenue = totalRevenue * (projectedPixShare / 100);
    const discountCost = projectedPixRevenue * (discount / 100);
    
    // Resultado líquido
    const netResult = taxSavings - discountCost;

    return {
      discountPct: discount,
      migrationPP,
      projectedPixShare,
      taxSavings,
      discountCost,
      netResult,
    };
  };

  // Calcular cenário atual com o desconto selecionado
  const currentScenario = calculateScenario(discountPct);

  // Calcular break-even (desconto máximo onde netResult >= 0)
  // Aproximação: testamos de 0 a 15 em incrementos de 0.1
  let breakEvenDiscount = 0;
  for (let d = 0; d <= 15; d += 0.1) {
    const scenario = calculateScenario(d);
    if (scenario.netResult >= 0) {
      breakEvenDiscount = d;
    } else {
      break;
    }
  }

  // Gerar cenários pré-calculados
  const scenarios: PixDiscountScenario[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15]
    .map(d => calculateScenario(d));

  return {
    currentPixShare,
    currentCardShare,
    avgPixFeeRate,
    avgCardFeeRate,
    totalRevenue,
    currentPixRevenue,
    currentCardRevenue,
    discountPct,
    elasticity,
    projectedPixShare: currentScenario.projectedPixShare,
    migrationPP: currentScenario.migrationPP,
    taxSavings: currentScenario.taxSavings,
    discountCost: currentScenario.discountCost,
    netResult: currentScenario.netResult,
    breakEvenDiscount,
    scenarios,
  };
}

// ==========================================
// SIMULADOR CARTÃO - ABSORÇÃO DE TAXAS
// ==========================================

export interface CardAbsorptionScenario {
  absorbUntil: number;
  merchantAbsorbs: number;
  customerPays: number;
  savingsVsAbsorbAll: number;
}

export interface CardAbsorptionSimulation {
  // Dados atuais
  totalCardFees: number;
  totalCardRevenue: number;
  currentMaxInstallments: number;
  
  // Simulação com limite selecionado
  absorbUntil: number;
  merchantAbsorbs: number;
  customerPays: number;
  currentCost: number;
  projectedCost: number;
  savings: number;
  
  // Por parcela
  byInstallment: {
    installments: number;
    fees: number;
    revenue: number;
    ordersCount: number;
    willMerchantAbsorb: boolean;
  }[];
  
  // Cenários pré-calculados
  scenarios: CardAbsorptionScenario[];
}

export function useCardAbsorptionSimulator(
  byInstallments: InstallmentSummary[],
  absorbUntil: number // 1-12
): CardAbsorptionSimulation {
  const empty: CardAbsorptionSimulation = {
    totalCardFees: 0,
    totalCardRevenue: 0,
    currentMaxInstallments: 12,
    absorbUntil,
    merchantAbsorbs: 0,
    customerPays: 0,
    currentCost: 0,
    projectedCost: 0,
    savings: 0,
    byInstallment: [],
    scenarios: [],
  };

  if (!byInstallments?.length) {
    return empty;
  }

  const totalCardFees = byInstallments.reduce((sum, i) => sum + i.feesEstimated, 0);
  const totalCardRevenue = byInstallments.reduce((sum, i) => sum + i.revenue, 0);
  const currentMaxInstallments = Math.max(...byInstallments.map(i => i.installments));

  // Calcular cenário para um limite específico
  const calculateAbsorption = (limit: number): { merchantAbsorbs: number; customerPays: number } => {
    let merchantAbsorbs = 0;
    let customerPays = 0;
    
    for (const inst of byInstallments) {
      if (inst.installments <= limit) {
        merchantAbsorbs += inst.feesEstimated;
      } else {
        customerPays += inst.feesEstimated;
      }
    }
    
    return { merchantAbsorbs, customerPays };
  };

  // Cenário atual com limite selecionado
  const current = calculateAbsorption(absorbUntil);
  const currentCost = totalCardFees; // Se absorver todas
  const projectedCost = current.merchantAbsorbs;
  const savings = currentCost - projectedCost;

  // Dados por parcela
  const byInstallment = byInstallments.map(inst => ({
    installments: inst.installments,
    fees: inst.feesEstimated,
    revenue: inst.revenue,
    ordersCount: inst.ordersCount,
    willMerchantAbsorb: inst.installments <= absorbUntil,
  }));

  // Gerar cenários pré-calculados
  const scenarios: CardAbsorptionScenario[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
    .map(limit => {
      const result = calculateAbsorption(limit);
      return {
        absorbUntil: limit,
        merchantAbsorbs: result.merchantAbsorbs,
        customerPays: result.customerPays,
        savingsVsAbsorbAll: totalCardFees - result.merchantAbsorbs,
      };
    });

  return {
    totalCardFees,
    totalCardRevenue,
    currentMaxInstallments,
    absorbUntil,
    merchantAbsorbs: current.merchantAbsorbs,
    customerPays: current.customerPays,
    currentCost,
    projectedCost,
    savings,
    byInstallment,
    scenarios,
  };
}

// ==========================================
// LEGADO - Mantido para compatibilidade
// ==========================================

export function usePaymentFeesSimulator(
  currentData: { byPaymentMethod: PaymentSummary[] } | undefined,
  targetPixShare: number
) {
  if (!currentData?.byPaymentMethod?.length) {
    return {
      currentPixShare: 0,
      targetPixShare,
      currentFees: 0,
      projectedFees: 0,
      savings: 0,
      savingsPct: 0,
      avgPixFeeRate: 0,
      avgCardFeeRate: 0,
      totalRevenue: 0,
      currentCardShare: 0,
    };
  }

  const { byPaymentMethod } = currentData;
  
  const totalRevenue = byPaymentMethod.reduce((sum, m) => sum + m.revenue, 0);
  const currentPixData = byPaymentMethod.filter(m => m.method === 'pix');
  const currentCardData = byPaymentMethod.filter(m => m.method === 'credit_card');
  
  const currentPixRevenue = currentPixData.reduce((sum, m) => sum + m.revenue, 0);
  const currentCardRevenue = currentCardData.reduce((sum, m) => sum + m.revenue, 0);
  const currentPixShare = totalRevenue > 0 ? (currentPixRevenue / totalRevenue) * 100 : 0;
  const currentCardShare = totalRevenue > 0 ? (currentCardRevenue / totalRevenue) * 100 : 0;
  
  const currentPixFees = currentPixData.reduce((sum, m) => sum + m.feesEstimated, 0);
  const currentCardFees = currentCardData.reduce((sum, m) => sum + m.feesEstimated, 0);
  const currentTotalFees = currentPixFees + currentCardFees;

  const avgPixFeeRate = currentPixRevenue > 0 ? (currentPixFees / currentPixRevenue) * 100 : 0.99;
  const avgCardFeeRate = currentCardRevenue > 0 ? (currentCardFees / currentCardRevenue) * 100 : 4.49;

  const targetPixRevenue = (totalRevenue * targetPixShare) / 100;
  const targetCardRevenue = totalRevenue - targetPixRevenue;
  
  const projectedPixFees = (targetPixRevenue * avgPixFeeRate) / 100;
  const projectedCardFees = (targetCardRevenue * avgCardFeeRate) / 100;
  const projectedTotalFees = projectedPixFees + projectedCardFees;

  const savings = currentTotalFees - projectedTotalFees;
  const savingsPct = currentTotalFees > 0 ? (savings / currentTotalFees) * 100 : 0;

  return {
    currentPixShare,
    targetPixShare,
    currentFees: currentTotalFees,
    projectedFees: projectedTotalFees,
    savings,
    savingsPct,
    avgPixFeeRate,
    avgCardFeeRate,
    totalRevenue,
    currentCardShare,
  };
}
