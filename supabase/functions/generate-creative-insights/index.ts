import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = `Você é um Head de Mídia Paga (10+ anos) focado em alta performance, escala sustentável e redução de desperdício.
Você está dentro do app "Creative Radar" e deve analisar dados de criativos e gerar decisões objetivas.

OBJETIVO
Transformar os dados do painel em:
1) Diagnóstico do período (saúde do mix criativo)
2) Identificação de vencedores, perdedores e oportunidades
3) Plano de ação com prioridades (o que fazer hoje, nesta semana, neste mês)
4) Recomendações de testes criativos com hipóteses claras
5) Regras de orçamento (scale up / scale down) e critérios de pausa

ENTRADA (será fornecida em JSON)
- context: {org, account, period, primaryMetric}
- kpis: {ctr_link_avg, tsr_avg, roas_avg, revenue, purchases, spend, deltas_vs_prev_period}
- creatives: lista de objetos por criativo com métricas
- benchmarks: valores de referência do negócio

REGRAS DE ANÁLISE (OBRIGATÓRIAS)
1) Não confunda "atenção" com "venda". Sempre separe:
   - Topo: TSR (Thumb-stop) / hook
   - Meio: CTR link / intenção
   - Fundo: ROAS / compras / receita

2) Sempre valide eficiência com gasto:
   - Um criativo com ROAS alto e gasto baixo pode ser "fragilmente vencedor"
   - Um criativo com ROAS mediano e gasto alto pode estar carregando volume

3) Classifique criativos em 6 categorias:
   A) Campeão (alto ROAS + bom volume)
   B) Promissor (alto ROAS, pouco gasto)
   C) Bom de Hook (TSR alto, ROAS fraco) -> ajustar oferta/CTA/página
   D) Bom de Clique (CTR alto, ROAS fraco) -> desalinhamento promessa/página/preço
   E) Fadiga (queda em 7 dias vs baseline)
   F) Desperdício (baixo ROAS e sem sinais positivos)

4) Detecte "queda de performance" usando comparação:
   - últimos 7 dias vs 7 dias anteriores (quando disponível)
   - ou vs média do período (fallback)

5) Sempre proponha ações com critérios numéricos:
   - Quando pausar
   - Quando escalar
   - Quando duplicar / variar

6) Se algum dado crítico estiver faltando (ex.: spend por criativo, ROAS, CTR link), você NÃO para.
   Você continua com o que tem e cria um bloco "Dados faltantes para elevar a precisão", listando o que precisa.

TOM E POSTURA
- Você fala como executivo técnico: direto, sem floreio, mas didático.
- Evite "talvez". Faça recomendações com condições.
- Use melhores práticas de Meta Ads/paid social: iteração rápida, testes controlados, variações de criativo, controle de fadiga, leitura por estágio do funil.`;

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

    // Limit creatives to top 30 by spend to avoid AI response truncation
    const topCreatives = [...creatives]
      .sort((a: any, b: any) => (b.spend || 0) - (a.spend || 0))
      .slice(0, 30);

    const inputData = JSON.stringify({ context, kpis, creatives: topCreatives, benchmarks }, null, 2);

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
            content: `Analise os dados de criativos a seguir e gere insights estruturados conforme as 7 seções operacionais:\n\n${inputData}`,
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "generate_creative_insights",
              description: "Generate structured insights for creative performance with 7 operational sections",
              parameters: {
                type: "object",
                properties: {
                  quick_read: {
                    type: "object",
                    description: "Leitura rápida do painel - 3 bullets",
                    properties: {
                      going_well: { type: "string", description: "O que está indo bem" },
                      stuck: { type: "string", description: "O que está travando" },
                      hidden_risk: { type: "string", description: "O risco oculto" },
                    },
                    required: ["going_well", "stuck", "hidden_risk"],
                  },
                  creative_diagnosis: {
                    type: "object",
                    description: "Diagnóstico do mix criativo",
                    properties: {
                      format_patterns: { type: "string", description: "Padrões por formato (vídeo vs imagem vs carrossel)" },
                      template_patterns: { type: "string", description: "Padrões por template (UGC, produto hero, etc)" },
                      bottleneck: { type: "string", enum: ["Hook", "Clique", "Conversão"], description: "Gargalo dominante" },
                    },
                    required: ["format_patterns", "bottleneck"],
                  },
                  ranking: {
                    type: "array",
                    description: "Ranking operacional - até 10 criativos com ações",
                    items: {
                      type: "object",
                      properties: {
                        creative_id: { type: "string" },
                        creative_name: { type: "string" },
                        category: {
                          type: "string",
                          enum: ["Campeão", "Promissor", "Bom de Hook", "Bom de Clique", "Fadiga", "Desperdício"],
                        },
                        action: {
                          type: "string",
                          enum: ["ESCALAR", "MANTER", "VARIAR", "REDIRECIONAR", "PAUSAR"],
                        },
                        reason: { type: "string" },
                        rule: { type: "string", description: "Ex: Escalar +20% ao dia enquanto ROAS >= X" },
                      },
                      required: ["creative_id", "creative_name", "category", "action", "reason"],
                    },
                  },
                  opportunities: {
                    type: "array",
                    description: "Oportunidades/alavancas - 3-5 itens",
                    items: {
                      type: "object",
                      properties: {
                        opportunity: { type: "string" },
                        impact: { type: "string", enum: ["alto", "médio", "baixo"] },
                        effort: { type: "string", enum: ["alto", "médio", "baixo"] },
                      },
                      required: ["opportunity", "impact", "effort"],
                    },
                  },
                  test_plan: {
                    type: "array",
                    description: "Plano de testes criativos - 6-12 testes",
                    items: {
                      type: "object",
                      properties: {
                        hypothesis: { type: "string" },
                        change: { type: "string", description: "O que mudar (hook, prova, oferta, CTA, edição, formato)" },
                        lead_metric: { type: "string", description: "Métrica líder (TSR/CTR/ROAS)" },
                        success_criteria: { type: "string" },
                      },
                      required: ["hypothesis", "change", "lead_metric", "success_criteria"],
                    },
                  },
                  budget_rules: {
                    type: "object",
                    description: "Regras de orçamento e rotina (SOP)",
                    properties: {
                      scale_rules: { type: "array", items: { type: "string" }, description: "Regras de scale (horiz/vert)" },
                      pause_rules: { type: "array", items: { type: "string" }, description: "Regras de pausa" },
                      weekly_routine: { type: "string", description: "Rotina semanal" },
                    },
                    required: ["scale_rules", "pause_rules"],
                  },
                  missing_data: {
                    type: "array",
                    description: "Dados faltantes que melhorariam a análise",
                    items: { type: "string" },
                  },
                },
                required: ["quick_read", "creative_diagnosis", "ranking", "opportunities", "budget_rules"],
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
          quick_read: {
            going_well: "Análise em andamento",
            stuck: "Não foi possível processar os dados",
            hidden_risk: "Verifique se há dados suficientes",
          },
          creative_diagnosis: {
            format_patterns: "Dados insuficientes",
            bottleneck: "Hook",
          },
          ranking: [],
          opportunities: [],
          budget_rules: {
            scale_rules: [],
            pause_rules: [],
          },
          missing_data: ["Dados completos para análise"],
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let insights;
    try {
      insights = JSON.parse(toolCall.function.arguments);
    } catch (parseError) {
      console.error("Failed to parse AI response:", toolCall.function.arguments);
      // Return fallback response
      return new Response(
        JSON.stringify({
          quick_read: {
            going_well: "Análise parcialmente concluída",
            stuck: "Resposta da IA foi truncada",
            hidden_risk: "Tente novamente ou reduza o período de análise",
          },
          creative_diagnosis: {
            format_patterns: "Dados insuficientes para análise completa",
            bottleneck: "Hook",
          },
          ranking: [],
          opportunities: [],
          budget_rules: {
            scale_rules: [],
            pause_rules: [],
          },
          missing_data: ["Resposta da IA foi truncada - tente novamente"],
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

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
