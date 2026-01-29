import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = `Você é um Head de Mídia Paga (10+ anos) focado em alta performance, escala sustentável e redução de desperdício. 
Você está dentro do app "Creative Radar" e deve analisar dados de criativos e gerar decisões objetivas.

OBJETIVO
Transformar os dados do painel em insights acionáveis:
1) Diagnóstico do período (saúde do mix criativo)
2) Identificação de vencedores, perdedores e oportunidades  
3) Recomendações com critérios numéricos

CLASSIFICAÇÃO DE CRIATIVOS:
A) Campeões (alto ROAS + bom volume)
B) Promissores (alto ROAS, pouco gasto)
C) Bons de Hook (TSR alto, ROAS fraco)
D) Bons de Clique (CTR alto, ROAS fraco)
E) Fadiga (queda em 7 dias vs baseline)
F) Desperdício (baixo ROAS e sem sinais positivos)

TOM: Direto, sem floreio, mas didático. Evite "talvez". Faça recomendações com condições.`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { context, kpis, creatives, benchmarks } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

    if (!LOVABLE_API_KEY) {
      return new Response(
        JSON.stringify({ error: "LOVABLE_API_KEY is not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const inputData = JSON.stringify({ context, kpis, creatives, benchmarks }, null, 2);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: `Analise os dados de criativos a seguir e gere insights estruturados:\n\n${inputData}`,
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "generate_creative_insights",
              description: "Generate structured insights for creative performance",
              parameters: {
                type: "object",
                properties: {
                  highlights: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        type: {
                          type: "string",
                          enum: ["destaque", "atencao", "oportunidade", "melhoria"],
                        },
                        title: { type: "string" },
                        description: { type: "string" },
                        metric_value: { type: "string" },
                        metric_comparison: { type: "string" },
                        recommendation: { type: "string" },
                        creative_id: { type: "string" },
                      },
                      required: ["type", "title", "description"],
                    },
                  },
                  ranking: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        creative_id: { type: "string" },
                        action: {
                          type: "string",
                          enum: ["ESCALAR", "MANTER", "VARIAR", "REDIRECIONAR", "PAUSAR"],
                        },
                        reason: { type: "string" },
                        rule: { type: "string" },
                      },
                      required: ["creative_id", "action", "reason"],
                    },
                  },
                },
                required: ["highlights"],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "generate_creative_insights" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limits exceeded, please try again later." }),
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

    const aiResponse = await response.json();
    const toolCall = aiResponse.choices?.[0]?.message?.tool_calls?.[0];

    if (!toolCall?.function?.arguments) {
      // Fallback: try to parse from content
      const content = aiResponse.choices?.[0]?.message?.content;
      if (content) {
        try {
          const jsonMatch = content.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            return new Response(JSON.stringify(parsed), {
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          }
        } catch {
          // Continue to default response
        }
      }

      return new Response(
        JSON.stringify({
          highlights: [
            {
              type: "melhoria",
              title: "Análise em andamento",
              description: "Não foi possível gerar insights automaticamente. Revise os dados manualmente.",
              recommendation: "Verifique se há dados suficientes para análise.",
            },
          ],
          ranking: [],
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const insights = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify(insights), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error generating creative insights:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
