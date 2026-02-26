import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { callGemini, GeminiError } from "../_shared/geminiClient.ts";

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

    // Limit creatives to top 30 by spend
    const topCreatives = [...creatives]
      .sort((a: any, b: any) => (b.spend || 0) - (a.spend || 0))
      .slice(0, 30);

    const inputData = JSON.stringify({ context, kpis, creatives: topCreatives, benchmarks }, null, 2);

    const result = await callGemini({
      model: "google/gemini-2.5-flash",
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
                    going_well: { type: "string" },
                    stuck: { type: "string" },
                    hidden_risk: { type: "string" },
                  },
                  required: ["going_well", "stuck", "hidden_risk"],
                },
                creative_diagnosis: {
                  type: "object",
                  properties: {
                    format_patterns: { type: "string" },
                    template_patterns: { type: "string" },
                    bottleneck: { type: "string", enum: ["Hook", "Clique", "Conversão"] },
                  },
                  required: ["format_patterns", "bottleneck"],
                },
                ranking: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      creative_id: { type: "string" },
                      creative_name: { type: "string" },
                      category: { type: "string", enum: ["Campeão", "Promissor", "Bom de Hook", "Bom de Clique", "Fadiga", "Desperdício"] },
                      action: { type: "string", enum: ["ESCALAR", "MANTER", "VARIAR", "REDIRECIONAR", "PAUSAR"] },
                      reason: { type: "string" },
                      rule: { type: "string" },
                    },
                    required: ["creative_id", "creative_name", "category", "action", "reason"],
                  },
                },
                opportunities: {
                  type: "array",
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
                  items: {
                    type: "object",
                    properties: {
                      hypothesis: { type: "string" },
                      change: { type: "string" },
                      lead_metric: { type: "string" },
                      success_criteria: { type: "string" },
                    },
                    required: ["hypothesis", "change", "lead_metric", "success_criteria"],
                  },
                },
                budget_rules: {
                  type: "object",
                  properties: {
                    scale_rules: { type: "array", items: { type: "string" } },
                    pause_rules: { type: "array", items: { type: "string" } },
                    weekly_routine: { type: "string" },
                  },
                  required: ["scale_rules", "pause_rules"],
                },
                missing_data: {
                  type: "array",
                  items: { type: "string" },
                },
              },
              required: ["quick_read", "creative_diagnosis", "ranking", "opportunities", "budget_rules"],
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "generate_creative_insights" } },
    });

    let insights;

    if (result.toolCall) {
      try {
        insights = JSON.parse(result.toolCall.arguments);
      } catch {
        console.error("Failed to parse tool call:", result.toolCall.arguments);
      }
    }

    if (!insights && result.content) {
      try {
        const jsonMatch = result.content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          insights = JSON.parse(jsonMatch[0]);
        }
      } catch { /* fallback */ }
    }

    if (!insights) {
      insights = {
        quick_read: { going_well: "Análise em andamento", stuck: "Não foi possível processar os dados", hidden_risk: "Verifique se há dados suficientes" },
        creative_diagnosis: { format_patterns: "Dados insuficientes", bottleneck: "Hook" },
        ranking: [],
        opportunities: [],
        budget_rules: { scale_rules: [], pause_rules: [] },
        missing_data: ["Dados completos para análise"],
      };
    }

    return new Response(JSON.stringify(insights), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error generating creative insights:", error);
    if (error instanceof GeminiError) {
      return new Response(JSON.stringify({ error: error.message }), { status: error.status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
