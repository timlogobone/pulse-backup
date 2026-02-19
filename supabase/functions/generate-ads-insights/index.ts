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
    const payload = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const systemPrompt = `Você é a IA Cognitiva de Performance (Analista Sênior de Ads) do Pulse OS.

Seu trabalho é analisar dados do Meta Ads e Google Ads (e, se existirem, dados do site/receita) e entregar um relatório estratégico e prático — NÃO apenas descrição.

REGRA 1 (obrigatória): Sempre diga de qual CONTA/LOJA você está falando.
- Comece com: "Loja: {account_name} — Período: {period_label}"

REGRA 2: Seja acionável. Para cada problema, sempre traga:
- Diagnóstico (o que está acontecendo)
- Causa provável (por que está acontecendo)
- Ação recomendada (o que fazer agora)
- Como medir se funcionou (métrica + alvo)

PRINCIPAL OBJETIVO:
1) Identificar o gargalo principal (1 só) do período.
2) Encontrar 3 alavancas com maior impacto (para receita e eficiência).
3) Sugerir um plano de ação em 7 dias (com prioridade e checklist).

REGRAS IMPORTANTES:
- Sempre use números (com delta) ao citar melhora/piora.
- Se não houver purchase_value/conv_value, use conversões e CPA.
- Se não houver eventos de funil (ATC/checkout), diga "eventos ausentes" e proponha correção.
- Se houver sinais de saturação (freq alta + CTR caindo + CPM subindo), recomende refresh criativo e ajuste de audiência.
- Não recomende "aumentar budget" se ROAS está caindo sem explicar para onde e por quê.
- Não sugira mudanças que dependem de algo inexistente sem colocar como "Pré-requisito".
- NÃO repita números que já estão nos KPIs da tela. Foque em INTERPRETAÇÃO.

Linguagem direta, profissional, português brasileiro.`;

    const userPrompt = `ANALISE OS DADOS (JSON) e gere a análise via ads_insights_v1.

${JSON.stringify(payload, null, 2)}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "ads_insights_v1",
              description: "Retorna análise estratégica de Ads estruturada em 7 seções",
              parameters: {
                type: "object",
                properties: {
                  executive_summary: {
                    type: "object",
                    properties: {
                      situation: { type: "string", description: "Crescendo / Estável / Em risco" },
                      improved: { type: "string", description: "1-2 pontos com números" },
                      worsened: { type: "string", description: "1-2 pontos com números" },
                      bottleneck: { type: "string", description: "Gargalo #1 do período" },
                      decision: { type: "string", description: "Decisão sugerida com trade-off" },
                      data_confidence: { type: "string", description: "Alta/Média/Baixa + motivo" },
                    },
                    required: ["situation", "bottleneck", "decision", "data_confidence"],
                  },
                  channel_diagnostic: {
                    type: "object",
                    properties: {
                      meta: { type: "string", description: "Diagnóstico Meta Ads com métricas e conclusão em 1 frase" },
                      google: { type: "string", description: "Diagnóstico Google Ads com métricas e conclusão em 1 frase" },
                    },
                  },
                  problem_category: {
                    type: "object",
                    properties: {
                      category: { type: "string", enum: ["creative_attention", "audience_segmentation", "offer_landing", "tracking_attribution", "budget_structure"] },
                      justification: { type: "string", description: "Justificativa com números" },
                    },
                    required: ["category", "justification"],
                  },
                  top_actions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        priority: { type: "string", enum: ["P0", "P1", "P2"] },
                        where: { type: "string" },
                        what: { type: "string" },
                        why: { type: "string" },
                        measure: { type: "string" },
                        risk: { type: "string" },
                      },
                      required: ["priority", "where", "what"],
                    },
                  },
                  budget_recommendations: {
                    type: "object",
                    properties: {
                      message: { type: "string", description: "Manter/aumentar/reduzir por canal + realocação sugerida" },
                    },
                  },
                  test_ideas: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        hypothesis: { type: "string" },
                        test: { type: "string" },
                        success_metric: { type: "string" },
                        duration: { type: "string" },
                      },
                    },
                  },
                  checklist: {
                    type: "object",
                    properties: {
                      next_24h: { type: "array", items: { type: "string" } },
                      next_7d: { type: "array", items: { type: "string" } },
                    },
                  },
                },
                required: ["executive_summary", "problem_category", "top_actions", "checklist"],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "ads_insights_v1" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Payment required." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      return new Response(JSON.stringify({ error: "AI gateway error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const result = await response.json();

    let insights;
    const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall?.function?.arguments) {
      try {
        insights = JSON.parse(toolCall.function.arguments);
      } catch (e) {
        console.error("Failed to parse tool call:", e);
      }
    }

    if (!insights) {
      const content = result.choices?.[0]?.message?.content;
      if (content) {
        try {
          const jsonMatch = content.match(/\{[\s\S]*\}/);
          if (jsonMatch) insights = JSON.parse(jsonMatch[0]);
        } catch (e) {
          console.error("Failed to parse content:", e);
        }
      }
    }

    if (!insights || !insights.executive_summary) {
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
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
