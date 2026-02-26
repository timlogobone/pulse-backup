import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { callGemini, GeminiError } from "../_shared/geminiClient.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface PaymentMethodData {
  method: string;
  gateway: string;
  orders_count: number;
  revenue: number;
  fees_estimated: number;
  fees_pct: number;
  share_orders: number;
  share_revenue: number;
  avg_ticket: number;
  customer_paid_interest?: number;
}

interface InstallmentData {
  installments: number;
  orders_count: number;
  revenue: number;
  fees_estimated: number;
  fees_pct: number;
  customer_paid_interest: number;
  profit_loss?: number;
  absorption_mode?: string;
}

interface AbsorptionRule {
  payment_method: string;
  gateway: string | null;
  absorption_mode: string;
  absorption_label: string;
  hybrid_threshold: number | null;
}

interface FeesInsightRequest {
  context: {
    org: string;
    account: string;
    timezone: string;
    period: {
      label: string;
      start: string;
      end: string;
    };
  };
  totals_kpis: {
    revenue_total: number;
    revenue_source?: 'products' | 'total';
    orders_total: number;
    fees_total: number;
    fees_pct_of_revenue: number;
    merchant_paid_fees: number;
    customer_paid_fees: number;
    fee_per_order_avg: number;
    installment_profit_loss?: number;
  };
  absorption_rules?: AbsorptionRule[];
  by_payment_method: PaymentMethodData[];
  by_installments: InstallmentData[];
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    
    let inputData: FeesInsightRequest;
    if (body.prompt) {
      const jsonMatch = body.prompt.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        inputData = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("Could not extract data from prompt");
      }
    } else {
      inputData = body;
    }

    const { context, totals_kpis, absorption_rules, by_payment_method, by_installments } = inputData;

    const formatCurrency = (value: number) => 
      `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const pixData = by_payment_method.filter(m => m.method === 'pix');
    const cardData = by_payment_method.filter(m => m.method === 'credit_card');
    
    const pixRevenue = pixData.reduce((sum, m) => sum + m.revenue, 0);
    const pixFees = pixData.reduce((sum, m) => sum + m.fees_estimated, 0);
    const cardRevenue = cardData.reduce((sum, m) => sum + m.revenue, 0);
    const cardFees = cardData.reduce((sum, m) => sum + m.fees_estimated, 0);
    
    const pixShare = totals_kpis.revenue_total > 0 ? (pixRevenue / totals_kpis.revenue_total) * 100 : 0;
    const cardShare = totals_kpis.revenue_total > 0 ? (cardRevenue / totals_kpis.revenue_total) * 100 : 0;

    const highCostInstallments = by_installments.filter(i => i.fees_pct > 8 && i.revenue > 0);
    const installmentsSummary = by_installments.map(i => {
      const profitLoss = i.profit_loss ?? 0;
      const absorptionLabel = i.absorption_mode === 'merchant_absorbs' ? 'Lojista' : 'Cliente';
      const profitLossStr = profitLoss !== 0 
        ? `, margem ${profitLoss > 0 ? '+' : ''}${formatCurrency(profitLoss)}`
        : '';
      return `${i.installments}x (${absorptionLabel}): ${i.orders_count} pedidos, ${formatCurrency(i.revenue)}, ${i.fees_pct.toFixed(1)}% taxa${profitLossStr}`;
    }).join('\n');

    let absorptionRulesSummary = "Não configuradas (assumindo lojista absorve todas as taxas)";
    if (absorption_rules && absorption_rules.length > 0) {
      absorptionRulesSummary = absorption_rules.map(r => {
        let desc = `- ${r.payment_method}`;
        if (r.gateway) desc += ` (${r.gateway})`;
        desc += `: ${r.absorption_label}`;
        if (r.absorption_mode === 'hybrid' && r.hybrid_threshold) {
          desc += ` — lojista absorve até ${r.hybrid_threshold}x, cliente paga a partir de ${r.hybrid_threshold + 1}x`;
        }
        return desc;
      }).join('\n');
    }

    const installmentProfitLoss = totals_kpis.installment_profit_loss ?? 0;
    const profitLossSummary = installmentProfitLoss !== 0
      ? `\n- **Margem sobre Parcelamento**: ${installmentProfitLoss > 0 ? '+' : ''}${formatCurrency(installmentProfitLoss)} (${installmentProfitLoss > 0 ? 'LUCRO' : 'PREJUÍZO'} — diferença entre juros cobrados do cliente e taxa do gateway)`
      : '';

    const systemPrompt = `Você é um analista financeiro especializado em taxas de pagamento e gateway para e-commerce brasileiro.
Analise os dados de taxas e forneça insights estratégicos acionáveis para otimizar custos.
Seja direto, específico e quantitativo. Use linguagem profissional em português brasileiro.
Formate os insights em Markdown para fácil leitura.

IMPORTANTE: Ao analisar "quem paga" as taxas, considere as REGRAS DE ABSORÇÃO configuradas pelo lojista.
- "Lojista absorve": a taxa é custo do lojista
- "Cliente paga juros": o cliente paga a taxa via juros/acréscimo
- "Híbrido": até certa parcela o lojista absorve, acima o cliente paga

IMPORTANTE: Quando o cliente paga juros, analise a MARGEM SOBRE PARCELAMENTO:
- Se a margem é POSITIVA: o lojista lucra com os juros (cobra mais do cliente do que paga ao gateway)
- Se a margem é NEGATIVA: o lojista tem prejuízo (paga mais ao gateway do que cobra do cliente)`;

    const userPrompt = `Analise os dados de taxas de pagamento do período ${context.period.start} a ${context.period.end}:

**RESUMO GERAL:**
- Receita Paga: ${formatCurrency(totals_kpis.revenue_total)}${totals_kpis.revenue_source === 'products' ? ' (apenas produtos)' : ''}
- Total de Pedidos: ${totals_kpis.orders_total.toLocaleString('pt-BR')}
- Taxas Estimadas: ${formatCurrency(totals_kpis.fees_total)}
- % da Receita em Taxas: ${totals_kpis.fees_pct_of_revenue.toFixed(2)}%
- Taxa Média por Pedido: ${formatCurrency(totals_kpis.fee_per_order_avg)}
- Lojista Absorve: ${formatCurrency(totals_kpis.merchant_paid_fees)}
- Cliente Paga (Juros): ${formatCurrency(totals_kpis.customer_paid_fees)}${profitLossSummary}

**REGRAS DE ABSORÇÃO CONFIGURADAS:**
${absorptionRulesSummary}

**POR MÉTODO DE PAGAMENTO:**
- PIX: ${formatCurrency(pixRevenue)} (${pixShare.toFixed(1)}% share), taxas ${formatCurrency(pixFees)} (${pixRevenue > 0 ? ((pixFees/pixRevenue)*100).toFixed(2) : 0}%)
- Cartão: ${formatCurrency(cardRevenue)} (${cardShare.toFixed(1)}% share), taxas ${formatCurrency(cardFees)} (${cardRevenue > 0 ? ((cardFees/cardRevenue)*100).toFixed(2) : 0}%)

**POR PARCELAS (CARTÃO) - com quem absorve e margem:**
${installmentsSummary || 'Sem dados de parcelamento'}

**PARCELAS DE ALTO CUSTO (taxa > 8%):**
${highCostInstallments.length > 0 
  ? highCostInstallments.map(i => `- ${i.installments}x: ${i.fees_pct.toFixed(1)}% taxa, ${formatCurrency(i.revenue)} receita`).join('\n')
  : 'Nenhuma identificada'}

Forneça uma análise detalhada em Markdown com:
1. **Diagnóstico**: Status geral das taxas vs benchmark do mercado (3-4% é saudável).
2. **Oportunidades de Economia**: Ações concretas para reduzir taxas ou aumentar margem.
3. **Alertas**: Pontos críticos que precisam de atenção imediata.
4. **Recomendação Principal**: A ação de maior impacto que deve ser priorizada.

Seja conciso mas acionável. Máximo 500 palavras.`;

    const result = await callGemini({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.4,
    });

    const content = result.content;
    if (!content) {
      throw new Error("No content in AI response");
    }

    return new Response(JSON.stringify({ insights: content }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("generate-fees-insights error:", error);
    if (error instanceof GeminiError) {
      return new Response(JSON.stringify({ error: error.message }), { status: error.status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
