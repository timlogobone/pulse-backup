import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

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
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const { context, metrics, byState, distribution, ticketRanges, simulation, opportunities } = body;

    const formatCurrency = (value: number) =>
      `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    // Build state profitability summary (top 10)
    const topStates = (byState || []).slice(0, 10).map((s: any) =>
      `${s.state}: ${s.orders} pedidos, ticket ${formatCurrency(s.avgTicket)}, frete médio ${formatCurrency(s.avgShipping)}, ${s.freeShippingPct.toFixed(0)}% grátis, frete/receita ${s.shippingRevenueRatio.toFixed(1)}%, margem líquida ${s.profitMarginPct.toFixed(1)}%`
    ).join("\n");

    // Ticket ranges summary
    const ticketSummary = (ticketRanges || []).map((t: any) =>
      `${t.label}: ${t.orders} pedidos, ${t.freeCount} grátis (${t.freePct.toFixed(0)}%), frete médio ${formatCurrency(t.avgShipping)}`
    ).join("\n");

    // Best simulation
    const bestSim = (simulation || []).reduce((best: any, s: any) =>
      s.netImpact > (best?.netImpact ?? -Infinity) ? s : best
    , null);

    const simSummary = bestSim
      ? `Threshold ótimo: R$ ${bestSim.threshold} — absorve ${bestSim.newFreeOrders} pedidos (custo ${formatCurrency(bestSim.additionalFreeCost)}), upsell estimado ${formatCurrency(bestSim.potentialUpsell)}, impacto líquido ${formatCurrency(bestSim.netImpact)}`
      : "Sem dados para simulação";

    // Opportunities summary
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

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.4,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      return new Response(
        JSON.stringify({ error: "AI gateway error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const result = await response.json();
    const content = result.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("No content in AI response");
    }

    return new Response(JSON.stringify({ insights: content }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("generate-shipping-insights error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
