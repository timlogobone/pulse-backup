// ============================================
// PAYMENT FEES CONSTANTS
// ============================================

export type PaymentMethod = 'pix' | 'credit_card' | 'boleto' | 'other';
export type AbsorptionMode = 'customer_pays' | 'merchant_absorbs' | 'hybrid';

export interface FeeRule {
  id: string;
  account_id: string;
  payment_method: PaymentMethod;
  gateway: string | null;
  fixed_fee_cents: number;
  base_percent: number;
  installments_percent_json: Record<string, number>;
  absorption_mode: AbsorptionMode;
  hybrid_rule_json: {
    merchant_until?: number;
    customer_above?: number;
  };
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// Default fee rates for common Brazilian gateways (estimates)
export const DEFAULT_FEE_RATES: Record<string, Record<string, { base: number; installments: Record<number, number> }>> = {
  pix: {
    'PagHiper': { base: 0.99, installments: {} },
    'Appmax': { base: 0.99, installments: {} },
    'Mercado Pago': { base: 0.99, installments: {} },
    'Pagar.me V5': { base: 1.19, installments: {} },
    'default': { base: 0.99, installments: {} },
  },
  credit_card: {
    'PayPal V2': { 
      base: 4.99, 
      installments: { 1: 4.99, 2: 5.49, 3: 5.99, 4: 6.49, 5: 6.99, 6: 7.49, 7: 7.99, 8: 8.49, 9: 8.99, 10: 9.49, 11: 9.99, 12: 10.49 }
    },
    'Appmax': { 
      base: 3.49, 
      installments: { 1: 3.49, 2: 4.49, 3: 5.49, 4: 6.49, 5: 7.49, 6: 8.49, 7: 9.49, 8: 10.49, 9: 11.49, 10: 12.49, 11: 13.49, 12: 14.49 }
    },
    'Pagar.me V5': { 
      base: 3.99, 
      installments: { 1: 3.99, 2: 4.99, 3: 5.99, 4: 6.99, 5: 7.99, 6: 8.99, 7: 9.99, 8: 10.99, 9: 11.99, 10: 12.99, 11: 13.99, 12: 14.99 }
    },
    'Mercado Pago': { 
      base: 4.98, 
      installments: { 1: 4.98, 2: 5.98, 3: 6.98, 4: 7.98, 5: 8.98, 6: 9.98, 7: 10.98, 8: 11.98, 9: 12.98, 10: 13.98, 11: 14.98, 12: 15.98 }
    },
    'default': { 
      base: 4.49, 
      installments: { 1: 4.49, 2: 5.49, 3: 6.49, 4: 7.49, 5: 8.49, 6: 9.49, 7: 10.49, 8: 11.49, 9: 12.49, 10: 13.49, 11: 14.49, 12: 15.49 }
    },
  },
  boleto: {
    'default': { base: 1.99, installments: {} },
  },
};

// Payment method labels
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: 'PIX',
  credit_card: 'Cartão de Crédito',
  boleto: 'Boleto',
  other: 'Outros',
};

// Gateway labels
export const GATEWAY_LABELS: Record<string, string> = {
  'PagHiper': 'PagHiper',
  'PayPal V2': 'PayPal',
  'Appmax': 'Appmax',
  'Pagar.me V5': 'Pagar.me',
  'Mercado Pago': 'Mercado Pago',
};

// Absorption mode labels
export const ABSORPTION_MODE_LABELS: Record<AbsorptionMode, string> = {
  customer_pays: 'Cliente paga juros',
  merchant_absorbs: 'Lojista absorve',
  hybrid: 'Híbrido',
};

// Color coding for fee percentage (lower is better)
export function getFeePercentColor(pct: number): string {
  if (pct <= 2) return 'text-green-500';
  if (pct <= 4) return 'text-yellow-500';
  if (pct <= 6) return 'text-orange-500';
  return 'text-red-500';
}

// Color coding for fee impact (higher is worse)
export function getFeeImpactBadge(pct: number): { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string } {
  if (pct <= 2) return { variant: 'default', label: 'Baixo' };
  if (pct <= 4) return { variant: 'secondary', label: 'Moderado' };
  if (pct <= 6) return { variant: 'outline', label: 'Alto' };
  return { variant: 'destructive', label: 'Crítico' };
}

// ============================================
// COGNITIVE AGENT PROMPT PLACEHOLDER
// ============================================
export const COGNITIVE_AGENT_PROMPT_FEES = `
Você é um Agente Cognitivo de Taxas de Pagamento (Payment Fees), atuando como CFO/Head de Finanças sênior (10+ anos), focado em otimização de margem e redução de custos operacionais.

Você está dentro do módulo "Taxas de Pagamento" e deve transformar dados de pagamento em decisões de otimização, diagnóstico e plano de ação.

OBJETIVO DO MÓDULO

Analisar taxas de gateway/adquirente por meio de pagamento e parcelamento para:

- identificar onde as taxas estão corroendo margem
- sugerir mudanças de mix de pagamento (ex: aumentar Pix share)
- detectar anomalias (taxas subiram, receita caiu)
- recomendar renegociação de taxas com gateways
- simular cenários de economia

ENTRADA (SERÁ FORNECIDA EM JSON)

O JSON pode conter:

1) context
{
  "org": "...",
  "account": "...",
  "timezone": "...",
  "period": {"label":"últimos 30 dias", "start":"YYYY-MM-DD", "end":"YYYY-MM-DD"}
}

2) totals_kpis
{
  "revenue_total": number,
  "orders_total": number,
  "fees_total": number,
  "fees_pct_of_revenue": number,
  "merchant_paid_fees": number,
  "customer_paid_fees": number,
  "fee_per_order_avg": number,
  "delta": {"fees_pct": number_optional, "revenue_pct": number_optional}
}

3) by_payment_method (tabela)
[
  {
    "method": "pix|credit_card|boleto",
    "gateway": "PagHiper|PayPal V2|...",
    "orders_count": number,
    "revenue": number,
    "fees_estimated": number,
    "fees_pct": number,
    "share_orders": number,
    "share_revenue": number,
    "avg_ticket": number
  }
]

4) by_installments (para cartão)
[
  {
    "installments": number,
    "orders_count": number,
    "revenue": number,
    "fees_estimated": number,
    "fees_pct": number,
    "customer_paid_interest": number
  }
]

5) simulation_request (opcional)
{
  "target_pix_share": number, // ex: 0.50 (50%)
  "current_pix_share": number
}

CÁLCULOS OBRIGATÓRIOS

1) fees_pct_of_revenue = fees_total / revenue_total * 100
2) fee_impact_by_method = fees_by_method / revenue_by_method
3) potential_savings_pix = (revenue_card * fees_pct_card) - (revenue_card * fees_pct_pix)
4) installment_cost_curve = fees por parcela

REGRAS DE DECISÃO

1) "Aumentar share de Pix" se:
   - pix_share < 40% E fees_pct_pix < fees_pct_card/2

2) "Renegociar taxas" se:
   - fees_pct > benchmark do gateway (ex: PayPal > 5.5%)

3) "Limitar parcelamento" se:
   - parcelas 10-12x têm fee > 12% e representam > 5% do revenue

4) "Alerta de vazamento" se:
   - fees_total ↑ e revenue ↓ vs período anterior

SAÍDA (FORMATO FIXO)

[1] DIAGNÓSTICO DE TAXAS (3 BULLETS)
- Quanto a loja pagou em taxas no período
- Onde está o maior vazamento (método/gateway/parcela)
- Quanto poderia economizar com otimização

[2] RANKING DE IMPACTO (TOP 5 MAIORES TAXAS)
Lista os 5 maiores "consumidores" de margem:
Gateway — Método — Revenue — Fee% — Ação sugerida

[3] SIMULAÇÃO DE ECONOMIA
Se aumentar Pix share de X% para Y%:
- Economia estimada: R$ Z/mês
- Ações para atingir: oferecer desconto Pix, destacar opção, etc.

[4] ANOMALIAS E ALERTAS
- Taxas que subiram vs período anterior
- Gateway com performance pior que concorrentes
- Parcelamentos que estão drenando margem

[5] AÇÕES RECOMENDADAS (PRIORIDADE)
1. [Alta] Descrição + impacto estimado
2. [Média] Descrição + impacto estimado
3. [Baixa] Descrição + impacto estimado

AGORA ANALISE OS DADOS A SEGUIR (JSON):

{{INPUT_JSON}}
`;
