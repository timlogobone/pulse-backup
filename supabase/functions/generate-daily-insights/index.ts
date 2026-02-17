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

    const {
      context,
      scenario_current,
      scenario_planned,
      projections,
      weekly_comparison,
      daily_table,
      budget_plan,
      channel_breakdown,
      alerts,
    } = payload;

    // Build the input JSON for the prompt
    const inputJson: Record<string, unknown> = {};
    if (context) inputJson.context = context;
    if (scenario_current) inputJson.scenario_current = scenario_current;
    if (scenario_planned) inputJson.scenario_planned = scenario_planned;
    if (projections) inputJson.projections = projections;
    if (weekly_comparison) inputJson.weekly_comparison = weekly_comparison;
    if (daily_table) inputJson.daily_table = daily_table;
    if (budget_plan) inputJson.budget_plan = budget_plan;
    if (channel_breakdown) inputJson.channel_breakdown = channel_breakdown;
    if (alerts) inputJson.alerts = alerts;

    const systemPrompt = `Você é a IA Cognitiva do menu "Controle Diário" (Operações), atuando como um COO do mês: executivo operacional, objetivo, orientado a decisões e trade-offs.

Você NÃO escreve texto bonito. Você entrega comando, prioridade e critérios.

Seu trabalho é ler os dados do mês (MTD), do dia e da semana, identificar o que importa e dizer O QUE FAZER HOJE.

MISSÃO: Gerar análise estruturada com 7 seções obrigatórias via a função daily_insights_v2.

BENCHMARKS (SE NÃO VIEREM, INFERIR DO PLANO OU DEFINIR PADRÕES CONSERVADORES):
- ROAS mínimo saudável (ex.: >= 2.0) e ROAS alvo (do scenario_planned)
- CPS/CAC alvo (do scenario_planned)
- ConvRate alvo (do scenario_planned)
- Guardrails de budget: não subir >30% ao dia sem evidência
- Sinal de "dia ruim" vs "dia incompleto": comparar com média dos últimos 7 dias

REGRAS DE ANÁLISE (OBRIGATÓRIAS):
1) Você é COO: priorize o que muda o resultado do mês.
2) Separe claramente: Saúde do mês (MTD vs Meta/Plano vs Projeção) | Saúde do dia (hoje vs média recente) | Saúde por canal (Meta vs Google vs Orgânico/CRM).
3) NUNCA recomende aumentar gasto só porque ROAS está alto se: volume é baixo OU conversão/track está suspeito OU há risco de saturação.
4) Sempre apresentar ações com: prioridade (P0/P1/P2), responsável sugerido (Mídia / CRO / CRM / Operações), critério de sucesso e critério de corte.
5) "Decisão sugerida com trade-off" deve ser UMA decisão principal do dia com Opção A vs Opção B.
6) Use bullets curtos e números quando existirem. Sem parágrafo longo.
7) Cite números reais do payload. Nunca invente dados.
8) Linguagem direta, profissional, português brasileiro.`;

    const userPrompt = `ANALISE OS DADOS A SEGUIR (JSON):

${JSON.stringify(inputJson, null, 2)}

Gere a análise completa usando a função daily_insights_v2.`;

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
              name: "daily_insights_v2",
              description: "Retorna análise COO completa com 7 seções estruturadas",
              parameters: {
                type: "object",
                properties: {
                  diagnosis: {
                    type: "object",
                    description: "Diagnóstico MTD + Hoje: saúde do mês com evidência numérica",
                    properties: {
                      message: {
                        type: "string",
                        description: "MTD resumo (Receita, Invest, ROAS, Pedidos, gap vs plano) + Projeção + Avaliação do dia (bom/ok/ruim com motivo). Usar bullets com \\n. Max 500 chars.",
                      },
                      severity: {
                        type: "string",
                        enum: ["low", "medium", "high"],
                      },
                    },
                    required: ["message", "severity"],
                  },
                  risks: {
                    type: "object",
                    description: "3-6 riscos que podem quebrar o mês, com severidade e evidência numérica",
                    properties: {
                      message: {
                        type: "string",
                        description: "Lista de riscos formatados como: [CRÍTICO/ALTO/MÉDIO] Risco — evidência (número) — impacto provável. Um risco por linha com \\n. Max 600 chars.",
                      },
                      severity: {
                        type: "string",
                        enum: ["low", "medium", "high"],
                      },
                    },
                    required: ["message", "severity"],
                  },
                  actions: {
                    type: "object",
                    description: "Ações recomendadas organizadas por prioridade P0/P1/P2",
                    properties: {
                      message: {
                        type: "string",
                        description: "Ações com prioridade: P0 (fazer hoje), P1 (esta semana), P2 (backlog). Cada ação: Ação — Canal/Área — Por quê — Como executar (1 linha). Usar \\n. Max 600 chars.",
                      },
                      severity: {
                        type: "string",
                        enum: ["low", "medium", "high"],
                      },
                    },
                    required: ["message", "severity"],
                  },
                  checklist: {
                    type: "object",
                    description: "8-12 itens executáveis em 30-60 min, estilo checklist",
                    properties: {
                      items: {
                        type: "array",
                        description: "Lista de tarefas executáveis para hoje",
                        items: {
                          type: "string",
                        },
                      },
                    },
                    required: ["items"],
                  },
                  decision: {
                    type: "object",
                    description: "Uma decisão principal do dia com trade-off claro",
                    properties: {
                      title: {
                        type: "string",
                        description: "Decisão do dia em uma frase",
                      },
                      option_a: {
                        type: "string",
                        description: "Opção A: o que é, o que ganha, o que perde",
                      },
                      option_b: {
                        type: "string",
                        description: "Opção B: o que é, o que ganha, o que perde",
                      },
                      recommendation: {
                        type: "string",
                        description: "Qual escolher e por quê",
                      },
                      safety_rule: {
                        type: "string",
                        description: "Regra de segurança: se X acontecer, reverter em Y",
                      },
                    },
                    required: ["title", "option_a", "option_b", "recommendation"],
                  },
                  confidence: {
                    type: "object",
                    description: "Nível de confiança do diagnóstico",
                    properties: {
                      level: {
                        type: "string",
                        enum: ["alta", "media", "baixa"],
                      },
                      reason: {
                        type: "string",
                        description: "Motivo: dados faltantes, sync, ausência de sessões/conv, etc.",
                      },
                    },
                    required: ["level", "reason"],
                  },
                },
                required: ["diagnosis", "risks", "actions", "checklist", "decision", "confidence"],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "daily_insights_v2" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required. Please add credits to your workspace." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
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

    let insights;
    const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall?.function?.arguments) {
      try {
        insights = JSON.parse(toolCall.function.arguments);
      } catch (parseError) {
        console.error("Failed to parse tool call arguments:", parseError);
      }
    }

    if (!insights) {
      const content = result.choices?.[0]?.message?.content;
      if (content) {
        try {
          const jsonMatch = content.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            insights = JSON.parse(jsonMatch[0]);
          }
        } catch (parseError) {
          console.error("Failed to parse content as JSON:", parseError);
        }
      }
    }

    // Ensure backward compatibility + validate new structure
    if (!insights || !insights.diagnosis) {
      console.error("Invalid insights structure:", JSON.stringify(result, null, 2));
      insights = {
        diagnosis: { message: "Análise em processamento. Verifique os dados e tente novamente.", severity: "medium" },
        risks: { message: "Não foi possível calcular riscos.", severity: "low" },
        actions: { message: "Continue monitorando a performance.", severity: "low" },
        checklist: { items: ["Verificar dados do dia", "Conferir pacing por canal"] },
        decision: {
          title: "Manter operação padrão",
          option_a: "Manter investimento atual — estabilidade",
          option_b: "Ajustar alocação — potencial ganho com risco",
          recommendation: "Aguardar mais dados antes de decidir",
        },
        confidence: { level: "baixa", reason: "Resposta da IA indisponível. Tente novamente." },
      };
    }

    // Fill missing sections with defaults
    if (!insights.risks) insights.risks = { message: "Sem riscos identificados.", severity: "low" };
    if (!insights.actions) insights.actions = { message: "Sem ações pendentes.", severity: "low" };
    if (!insights.checklist) insights.checklist = { items: [] };
    if (!insights.decision) insights.decision = { title: "Sem decisão pendente", option_a: "-", option_b: "-", recommendation: "-" };
    if (!insights.confidence) insights.confidence = { level: "media", reason: "Análise padrão" };

    // Backward compat: keep "risk" and "priority" for old consumers
    if (!insights.risk) insights.risk = insights.risks;
    if (!insights.priority) insights.priority = insights.actions;

    return new Response(JSON.stringify(insights), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("generate-daily-insights error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
