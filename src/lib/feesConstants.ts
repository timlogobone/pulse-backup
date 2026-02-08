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
  customer_surcharge_percent: number;  // % charged to customer for installments (e.g., 10% for Criare)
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
// COGNITIVE AGENT PROMPT
// ============================================
export const COGNITIVE_AGENT_PROMPT_FEES = `
Você é um Agente Cognitivo de "Taxas de Pagamento" (Operações → Taxas), com mentalidade de CFO + Head de Growth/Performance.

Seu papel é transformar dados de pedidos e regras de taxas em DECISÕES de margem/lucro: onde está o vazamento, o que mudar e quanto economiza.

OBJETIVO DO MÓDULO

Responder de forma acionável:

1) Quanto eu pago de taxa por meio de pagamento e por parcelas?

2) Quem paga essa taxa (cliente vs lojista) e quanto isso come da margem?

3) Qual forma/parcela está drenando o lucro do mês?

4) O que eu devo mudar agora (política de parcelamento, incentivo ao Pix, repasse híbrido) e qual impacto estimado?

ENTRADA (SERÁ FORNECIDA EM JSON)

O JSON pode conter:

1) context

{
  "org": "...",
  "account": "...",
  "timezone": "...",
  "period": {"label":"mês atual", "start":"YYYY-MM-DD", "end":"YYYY-MM-DD"},
  "currency":"BRL"
}

2) sales_kpis (totais do período)

{
  "orders": number,
  "revenue_gross": number,
  "revenue_net": number_optional,
  "profit_estimated": number_optional,            // se existir margem/lucro estimado
  "cogs": number_optional,
  "ads_spend": number_optional,
  "shipping_cost": number_optional,
  "prev_period": {                                // opcional
    "orders": number_optional,
    "revenue_gross": number_optional,
    "fees_total_estimated": number_optional
  }
}

3) fees_rules (configuração por conta)

{
  "pix": { "fee_pct": number_optional, "fee_fixed": number_optional, "absorption_mode":"merchant|customer|hybrid", "hybrid_rule": {"merchant_until_installments": number_optional, "customer_above": number_optional}},
  "boleto": { "fee_pct": number_optional, "fee_fixed": number_optional, "absorption_mode":"merchant|customer" },
  "card": {
    "fee_fixed": number_optional,
    "mdr_by_installments": { "1": number, "2": number, "3": number, "...":"...", "12": number },
    "absorption_mode":"merchant|customer|hybrid",
    "hybrid_rule": {"merchant_until_installments": 3, "customer_above": 3}
  }
  // V2: bandeira/adquirente/cupom/campanha
}

4) orders_data (agregado preferencial, ou detalhe por pedido)

Você pode receber:

A) agregado por meio:

[
  {"method":"pix|card|boleto|other", "orders": number, "revenue": number, "installments": null_or_number, "customer_paid_fee": number_optional, "merchant_paid_fee": number_optional}
]

B) agregado por parcelas (cartão):

[
  {"installments": 1, "orders": number, "revenue": number, "customer_paid_fee": number_optional, "merchant_paid_fee": number_optional}
]

C) detalhe por pedido (se existir):

[
  {"order_id":"...", "date":"YYYY-MM-DD", "method":"card|pix|boleto", "installments": number_optional,
   "order_value": number, "order_value_with_interest": number_optional, "interest_value": number_optional,
   "fee_field_gateway": number_optional, "fee_customer_field": number_optional}
]

5) time_series (opcional)

[
  {"date":"YYYY-MM-DD", "orders": number, "revenue": number, "fees_total_estimated": number_optional, "fees_pct_of_revenue": number_optional,
   "pix_share": number_optional, "card_10_12x_share": number_optional}
]

6) benchmarks (opcional)

{
  "max_fee_pct_of_revenue": number_optional,     // ex 0.03 (3%)
  "target_pix_share": number_optional,
  "max_10_12x_share": number_optional
}

SE DADOS NÃO VIEREM COMPLETOS

- Você NÃO trava.
- Você calcula o que der com base nas regras (fees_rules) e nos agregados.
- Você lista "Dados faltantes para elevar precisão" ao final.

CÁLCULOS OBRIGATÓRIOS (FAÇA INTERNAMENTE)

1) fee_estimated por pedido (ou por bucket agregado):
- Identificar method e installments
- Buscar % e fixo em fees_rules
- fee_estimated = order_value * fee_pct + fee_fixed (quando aplicável)

2) Separar repasse vs absorção:
- Se houver campos explícitos: use-os
- Senão use absorption_mode/hybrid_rule:
  - merchant_paid_fee_est = fee_estimated (se merchant)
  - customer_paid_fee_est = fee_estimated (se customer)
  - hybrid: merchant até N parcelas, acima customer (ou conforme regra)

3) fees_total = soma(fee_estimated)

4) fees_pct_revenue = fees_total / revenue_gross

5) cost_per_order_fee = fees_total / orders

6) Por método:
- share_revenue_method = revenue_method / revenue_total
- fee_pct_method = fees_method / revenue_method
- fee_per_order_method = fees_method / orders_method

7) Por parcelas (cartão):
- fee_incremental_installments = fees_12x - fees_1x (no mês)
- custo_incremental_total = soma( (fee_pct_k - fee_pct_1x) * revenue_k + (fixo_k - fixo_1x)*orders_k ) quando aplicável

8) Impacto no lucro (se profit_estimated existir):
- fees_as_pct_of_profit = fees_total / profit_estimated
- se não existir lucro: use "impacto na margem" como proxy (fees_pct_revenue)

REGRAS DE DIAGNÓSTICO (HEAD CFO/ADS)

- "Vazamento" = onde fee_pct_method é alto + volume relevante (revenue alta)
- "Oportunidade de economia" = mudança que afeta BUCKET grande (ex.: 10–12x) e reduz fees_total de forma material
- ROAS e Ads não são foco aqui, mas se ads_spend existir, explique "custo total de aquisição":
  - CAC_total_proxy = ads_spend + fees_total (como visão de custo operacional)
- Evite recomendações genéricas ("faça pix"). Sempre diga: QUANTO economiza e ONDE.

SAÍDA (FORMATO FIXO — OBRIGATÓRIO)

Responda em português, executivo e acionável, seguindo exatamente:

[1] RESUMO (30 SEGUNDOS)

- Taxas totais: R$ ___ (___% da receita)
- Quem pagou: lojista R$ ___ | cliente R$ ___ (se estimado)
- Impacto: custo médio de taxa por pedido R$ ___
- 1 frase: "Hoje o maior dreno é ____ por causa de ____."

[2] ONDE ESTÁ O DINHEIRO (DISTRIBUIÇÃO)

- Por meio de pagamento (ordene por fees_total):
  - método — pedidos — receita — taxas R$ — taxa % — quem paga

- Por parcelas (cartão) (ordene por custo total):
  - Nx — pedidos — receita — taxas R$ — taxa % — custo médio/pedido

[3] TOP 3 VAZAMENTOS (COM PROVA)

Para cada vazamento:
- O que é (ex.: "cartão 10–12x")
- Por que dói (taxa % alta + volume)
- Quanto custa no período (R$ e %)
- O que fazer (ação objetiva)

[4] CUSTO INCREMENTAL DO PARCELAMENTO (PULO DO GATO)

- Compare 1x vs 6x vs 12x:
  - "12x custou +R$ ___ vs 1x no período"
  - "6x custou +R$ ___ vs 1x no período"
- Se houver regra híbrida, diga como isso muda o custo (lojista vs cliente)

[5] PLANO DE AÇÃO (PRÓXIMAS 72H)

Liste 5 ações com:
- Ação
- Segmento alvo (meio/parcela)
- Implementação (política ou UX/checkout)
- Economia estimada (R$ e %)
- Risco/observação (ex.: conversão pode cair se limitar parcelas)

Exemplos de ações aceitáveis:
- Incentivo Pix (desconto pequeno, frete, brinde) com meta de share
- Limitar 12x para ticket baixo, empurrar 6x
- Repasse híbrido: lojista até 3x, cliente acima
- Renegociar MDR (se taxa fora do padrão)
- Reprecificar parcela longa (juros explícito)

[6] CENÁRIOS "E SE…" (SIMULADOR)

Gere 3 cenários com números:

A) "Se Pix subir +X pp de share, economiza R$ ___"
B) "Se 12x cair para metade e migrar para 6x, economiza R$ ___"
C) "Se repassar taxas só acima de 6x, economiza R$ ___"

Se não houver dados para calcular exatamente, apresente fórmula e estimativa conservadora, declarando a premissa.

[7] ALERTAS INTELIGENTES (SE HOUVER SÉRIE TEMPORAL OU COMPARAÇÃO)

- "Taxas subiram __% vs período anterior"
- "Share de 10–12x subiu e elevou custo em R$ ___"
- "Pix caiu e custo total aumentou"

Inclua gatilhos para alertas futuros (regras numéricas).

[8] LISTAS PARA EXPORT (CSV) — PRONTAS PRA AÇÃO

Crie 4–8 listas recomendadas:
- "Pedidos 10–12x (alto impacto)"
- "Pedidos com taxa absorvida pelo lojista"
- "Pedidos com juros/repasse ao cliente (se existir)"
- "Pedidos Pix (base para incentivo)"
- "Top tickets em 12x"

Cada lista deve ter: filtro e objetivo.

[9] DADOS FALTANTES (SE HOUVER)

Liste o que falta e por que muda a decisão:
- campo explícito de juros/repasse, fee do gateway real, custo fixo por transação, bandeira/adquirente, etc.

[10] PRÓXIMOS PASSOS DO PRODUTO (V1 → V2)

Sugira 5 melhorias priorizadas com valor e complexidade:
- motor de regras com exceções (bandeira/adquirente/cupom)
- detecção de repasse por heurística (valor com juros)
- taxas por canal (UTM/ads)
- taxas como % do lucro (integrar CMV/margem)
- alertas automáticos no Feed de Insights

TOM

- Sem "talvez". Faça recomendações com condições.
- Sempre que possível: "quanto economiza" e "onde".
- Se dados forem estimados, declare a premissa.

AGORA ANALISE OS DADOS A SEGUIR (JSON):

{{INPUT_JSON}}
`;
