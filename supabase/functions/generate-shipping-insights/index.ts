import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { callGemini, GeminiError } from "../_shared/geminiClient.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();

    const { context, metrics, byState, distribution, ticketRanges, simulation, opportunities } = body;

    const formatCurrency = (value: number) =>
      `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const topStates = (byState || []).slice(0, 10).map((s: any) =>
      `${s.state}: ${s.orders} pedidos, ticket ${formatCurrency(s.avgTicket)}, frete médio ${formatCurrency(s.avgShipping)}, ${s.freeShippingPct.toFixed(0)}% grátis, frete/receita ${s.shippingRevenueRatio.toFixed(1)}%, margem líquida ${s.profitMarginPct.toFixed(1)}%`
    ).join("\n");

    const ticketSummary = (ticketRanges || []).map((t: any) =>
      `${t.label}: ${t.orders} pedidos, ${t.freeCount} grátis (${t.freePct.toFixed(0)}%), frete médio ${formatCurrency(t.avgShipping)}`
    ).join("\n");

    const bestSim = (simulation || []).reduce((best: any, s: any) =>
      s.netImpact > (best?.netImpact ?? -Infinity) ? s : best
    , null);

    const simSummary = bestSim
      ? `Threshold ótimo: R$ ${bestSim.threshold} — absorve ${bestSim.newFreeOrders} pedidos (custo ${formatCurrency(bestSim.additionalFreeCost)}), upsell estimado ${formatCurrency(bestSim.potentialUpsell)}, impacto líquido ${formatCurrency(bestSim.netImpact)}`
      : "Sem dados para simulação";

    const oppSummary = (opportunities || []).map((o: any) =>
      `[${o.impact.toUpperCase()}] ${o.title}: ${o.description} (${o.metric})`
    ).join("\n");

    const systemPrompt = `Você é um Head de Logística e Growth de e-commerce brasileiro. Sua análise combina eficiência logística com impacto comercial.

ESTILO:
- Seja direto, quantitativo e acionável
- Priorize impacto financeiro em cada recomendação
- Use Markdown para estruturar
- Máximo 600 palavras

ESTRUTURA OBRIGATÓRIA:
## 🔍 Leitura Rápida
3 bullets: O que vai bem | O que está travado | Risco oculto

## 📊 Diagnóstico por UF
Análise dos estados mais relevantes. Identifique:
- Estados com frete caro vs ticket baixo (risco)
- Estados com margem líquida comprimida  
- Estados onde frete grátis pode ser expandido

## 🎯 Simulador de Frete Grátis
Analise o threshold ótimo e projete o impacto. Considere:
- Custo de absorção vs receita incremental por upsell
- Em qual faixa de ticket o frete grátis faz mais sentido

## ⚡ Top 3 Ações Imediatas
Ações concretas com prazo de 72h, ordenadas por impacto.
Cada ação: [IMPACTO] Descrição + meta quantitativa

## 🚨 Alertas
Riscos que precisam de atenção.`;

    const userPrompt = `Analise os dados de frete de "${context.account}" (${context.period}):

**MÉTRICAS GERAIS:**
- Pedidos: ${metrics.totalOrders.toLocaleString("pt-BR")}
- Receita: ${formatCurrency(metrics.totalRevenue)}
- Total Frete: ${formatCurrency(metrics.totalShipping)} (${metrics.shippingRevenueRatio.toFixed(1)}% da receita)
- Frete Médio (pago): ${formatCurrency(metrics.avgShippingPaid)}
- Frete Grátis: ${metrics.freeShippingPct.toFixed(1)}% (${metrics.freeShippingCount} pedidos)
- Ticket c/ Frete Grátis: ${formatCurrency(metrics.avgTicketWithFreeShipping)}
- Ticket c/ Frete Pago: ${formatCurrency(metrics.avgTicketWithPaidShipping)}

**RENTABILIDADE POR UF (TOP 10):**
${topStates || "Sem dados"}

**FRETE POR FAIXA DE TICKET:**
${ticketSummary || "Sem dados"}

**SIMULAÇÃO FRETE GRÁTIS:**
${simSummary}

**OPORTUNIDADES DETECTADAS AUTOMATICAMENTE:**
${oppSummary || "Nenhuma"}

**DISTRIBUIÇÃO DE VALORES DE FRETE:**
${(distribution || []).map((d: any) => `${d.range}: ${d.count} (${d.pct.toFixed(1)}%)`).join(", ")}`;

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
    console.error("generate-shipping-insights error:", error);
    if (error instanceof GeminiError) {
      return new Response(
        JSON.stringify({ error: error.message }),
        { status: error.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
