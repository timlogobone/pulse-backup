import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function truncatePayload(payload: Record<string, any>): Record<string, any> {
  const trimmed: Record<string, any> = {};
  for (const key of ["account_name", "currency", "timezone", "period_label", "comparison_mode"]) {
    if (payload[key] !== undefined) trimmed[key] = payload[key];
  }
  if (payload.meta_kpis) trimmed.meta_kpis = payload.meta_kpis;
  if (payload.google_kpis) trimmed.google_kpis = payload.google_kpis;
  if (payload.comparison_kpis) trimmed.comparison_kpis = payload.comparison_kpis;
  if (payload.weekly_data) trimmed.weekly_data = payload.weekly_data;
  if (payload.top_creatives && Array.isArray(payload.top_creatives)) {
    trimmed.top_creatives = payload.top_creatives.slice(0, 15).map((c: any) => ({
      ad_name: c.ad_name, campaign_name: c.campaign_name,
      spend: c.spend, revenue: c.revenue, roas: c.roas,
      ctr_link: c.ctr_link, cpm: c.cpm, cpa: c.cpa, frequency: c.frequency,
    }));
  }
  if (payload.daily_series && Array.isArray(payload.daily_series)) {
    trimmed.daily_series = payload.daily_series.slice(0, 31).map((d: any) => ({
      date: d.date, spend: d.spend, revenue: d.revenue, cpm: d.cpm, ctr_link: d.ctr_link, roas: d.roas,
    }));
  }
  return trimmed;
}

async function callAIWithRetry(body: any, apiKey: string, retries = 2): Promise<Response> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (response.ok || response.status === 429 || response.status === 402) {
      return response;
    }
    console.error(`AI gateway attempt ${attempt + 1} failed: ${response.status}`);
    if (attempt < retries) {
      await new Promise(r => setTimeout(r, 2000 * (attempt + 1)));
    } else {
      return response;
    }
  }
  throw new Error("All retries exhausted");
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const trimmedPayload = truncatePayload(payload);

    const systemPrompt = `Você é a IA Cognitiva de Performance (Analista Sênior de Ads) do Pulse OS.
Analise dados de Ads e entregue relatório estratégico e prático.
REGRA 1: Sempre cite conta/loja e período.
REGRA 2: Seja acionável — diagnóstico, causa, ação, métrica de sucesso.
REGRA 3: NÃO repita números brutos. Foque em INTERPRETAÇÃO e decisão.
Responda EXCLUSIVAMENTE com JSON válido (sem markdown) no formato especificado.
Linguagem direta, profissional, português brasileiro.`;

    const userPrompt = `Analise estes dados de Ads e retorne APENAS um JSON com estas chaves:
- executive_summary (situation, improved, worsened, bottleneck, decision, data_confidence)
- channel_diagnostic (meta, google)
- problem_category (category: creative_attention|audience_segmentation|offer_landing|tracking_attribution|budget_structure, justification)
- top_actions (array de {priority: P0|P1|P2, where, what, why, measure, risk})
- budget_recommendations (message)
- test_ideas (array de {hypothesis, test, success_metric, duration})
- checklist (next_24h: string[], next_7d: string[])

DADOS:
${JSON.stringify(trimmedPayload)}`;

    const response = await callAIWithRetry({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }, LOVABLE_API_KEY);

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Tente novamente em alguns minutos." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Créditos insuficientes." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const errorText = await response.text();
      console.error("AI gateway final error:", response.status, errorText);
      return new Response(JSON.stringify({ error: "Erro temporário no serviço de IA. Tente novamente em alguns segundos." }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const result = await response.json();
    const content = result.choices?.[0]?.message?.content || "";

    let insights;
    try {
      insights = JSON.parse(content);
    } catch {
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        try { insights = JSON.parse(jsonMatch[1].trim()); } catch { /* fallback */ }
      }
      if (!insights) {
        const objMatch = content.match(/\{[\s\S]*\}/);
        if (objMatch) {
          try { insights = JSON.parse(objMatch[0]); } catch { /* fallback */ }
        }
      }
    }

    // Also check tool_calls response
    if (!insights) {
      const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
      if (toolCall?.function?.arguments) {
        try { insights = JSON.parse(toolCall.function.arguments); } catch { /* fallback */ }
      }
    }

    if (!insights || !insights.executive_summary) {
      console.error("Could not parse AI response:", content.slice(0, 500));
      insights = {
        executive_summary: { situation: "Indisponível", bottleneck: "Dados insuficientes", decision: "Aguardar mais dados", data_confidence: "Baixa — resposta da IA indisponível" },
        problem_category: { category: "tracking_attribution", justification: "Não foi possível analisar" },
        top_actions: [{ priority: "P0", where: "Geral", what: "Verificar dados e tentar novamente" }],
        checklist: { next_24h: ["Verificar dados"], next_7d: ["Tentar novamente"] },
      };
    }

    return new Response(JSON.stringify(insights), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    console.error("generate-ads-insights error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Erro desconhecido" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
