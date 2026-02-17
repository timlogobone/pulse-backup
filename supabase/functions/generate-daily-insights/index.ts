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

    const systemPrompt = `Você é a IA Cognitiva do menu "Controle Diário", atuando como COO do mês: executivo operacional focado em decisões e trade-offs.

REGRA ABSOLUTA: NÃO repita números brutos (Receita MTD, ROAS, Pedidos, Invest) que já estão nos KPIs da tela. O usuário JÁ VÊ esses números. Seu trabalho é INTERPRETAR, não repetir.

FOCO: Tendências, comparações semanais, anomalias, causas raiz e o que FAZER.

MISSÃO: Gerar análise via função daily_insights_v2 com 6 seções.

REGRAS DE CONTEÚDO:
1) DIAGNÓSTICO: Interprete os dados. Ex: "Conversão caiu 18% vs W2, puxada por queda no Google" ou "Receita acelerou +12% vs semana passada mas sustentada por ticket, não volume". NUNCA escreva "Receita é R$ X, ROAS é Y" — isso já está na tela.
2) RISCOS: Prescreva o que pode quebrar o mês COM evidência de tendência. Ex: "Se Conv% continuar no ritmo de W3, gap sobe para R$ X".
3) AÇÕES: Cada ação em 1 linha com P0/P1/P2. Específicas ao contexto. Ex: "P0 — Meta: pausar adset X que gastou R$ Y com ROAS abaixo de Z".
4) CHECKLIST: 6-10 itens ESPECÍFICOS baseados nos dados reais, não genéricos. Ex: "Revisar campanha Meta que gastou R$ X com ROAS < Y" em vez de "Conferir campanhas".
5) DECISÃO: UMA decisão principal com Opção A vs B, trade-off claro.
6) Use bullets curtos. Sem parágrafo longo. Máximo 1 linha por bullet.

REGRA CRÍTICA DE COMPARAÇÃO SEMANAL:
- A semana atual (is_current=true) é INCOMPLETA. NUNCA compare totais brutos de uma semana incompleta vs uma semana completa.
- Use SEMPRE as médias diárias (revenue_daily_avg, spend_daily_avg, orders_daily_avg) para comparar semanas.
- Exemplo CORRETO: "Média diária de receita em W3 (R$ 5.200/dia em 3 dias) está 12% acima da média de W2 (R$ 4.640/dia em 7 dias)"
- Exemplo ERRADO: "W3 faturou R$ 15.600 vs R$ 32.480 de W2" — isso é enganoso porque W3 tem menos dias.
- Quando a semana atual tiver poucos dias (1-2), sinalize que a amostra é pequena e foque mais na tendência dos últimos dias da daily_table.

ANÁLISE OBRIGATÓRIA:
- Compare médias diárias entre semanas (W atual vs W-1), nunca totais brutos
- Analise tendência dos últimos 3-5 dias na daily_table para detectar aceleração ou desaceleração
- Identifique qual ALAVANCA (tráfego/conversão/ticket/investimento) está mais defasada
- Separe saúde por canal (Meta vs Google vs Orgânico)
- NUNCA recomende aumentar gasto se: volume baixo OU tracking suspeito OU risco saturação
- Ações com: responsável (Mídia/CRO/CRM/Ops), critério de sucesso e de corte

Linguagem direta, profissional, português brasileiro.`;

    const userPrompt = `ANALISE OS DADOS (JSON) e gere a análise via daily_insights_v2.
LEMBRE: NÃO repita números que já estão nos KPIs. Foque em INTERPRETAÇÃO e AÇÃO.

${JSON.stringify(inputJson, null, 2)}`;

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
              description: "Retorna análise COO estruturada com 6 seções",
              parameters: {
                type: "object",
                properties: {
                  diagnosis: {
                    type: "object",
                    description: "Interpretação do mês + dia: tendências, comparações semanais, anomalias. NÃO repita números brutos.",
                    properties: {
                      message: {
                        type: "string",
                        description: "Interpretação com bullets (\\n). Foque em tendências e causas, não em listar KPIs. Max 400 chars.",
                      },
                      severity: { type: "string", enum: ["low", "medium", "high"] },
                    },
                    required: ["message", "severity"],
                  },
                  risks: {
                    type: "object",
                    description: "3-5 riscos prescritivos com tendência e impacto projetado",
                    properties: {
                      message: {
                        type: "string",
                        description: "Riscos: [CRÍTICO/ALTO/MÉDIO] Risco — tendência — impacto projetado. Um por linha (\\n). Max 500 chars.",
                      },
                      severity: { type: "string", enum: ["low", "medium", "high"] },
                    },
                    required: ["message", "severity"],
                  },
                  actions: {
                    type: "object",
                    description: "Ações P0/P1/P2 específicas ao contexto, 1 linha cada",
                    properties: {
                      message: {
                        type: "string",
                        description: "P0/P1/P2: Ação — Canal/Área — Critério sucesso/corte. Max 500 chars.",
                      },
                      severity: { type: "string", enum: ["low", "medium", "high"] },
                    },
                    required: ["message", "severity"],
                  },
                  checklist: {
                    type: "object",
                    description: "6-10 itens específicos ao contexto (baseados nos dados reais), executáveis em 30-60 min",
                    properties: {
                      items: {
                        type: "array",
                        description: "Tarefas específicas e acionáveis baseadas nos dados reais fornecidos",
                        items: { type: "string" },
                      },
                    },
                    required: ["items"],
                  },
                  decision: {
                    type: "object",
                    description: "Uma decisão principal do dia com trade-off claro",
                    properties: {
                      title: { type: "string", description: "Decisão do dia em uma frase" },
                      option_a: { type: "string", description: "Opção A: o que é, o que ganha, o que perde" },
                      option_b: { type: "string", description: "Opção B: o que é, o que ganha, o que perde" },
                      recommendation: { type: "string", description: "Qual escolher e por quê" },
                      safety_rule: { type: "string", description: "Se X acontecer, reverter em Y" },
                    },
                    required: ["title", "option_a", "option_b", "recommendation"],
                  },
                  confidence: {
                    type: "object",
                    description: "Nível de confiança do diagnóstico",
                    properties: {
                      level: { type: "string", enum: ["alta", "media", "baixa"] },
                      reason: { type: "string", description: "Motivo breve" },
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
        confidence: { level: "baixa", reason: "Resposta da IA indisponível" },
      };
    }

    if (!insights.risks) insights.risks = { message: "Sem riscos identificados.", severity: "low" };
    if (!insights.actions) insights.actions = { message: "Sem ações pendentes.", severity: "low" };
    if (!insights.checklist) insights.checklist = { items: [] };
    if (!insights.decision) insights.decision = { title: "Sem decisão pendente", option_a: "-", option_b: "-", recommendation: "-" };
    if (!insights.confidence) insights.confidence = { level: "media", reason: "Análise padrão" };

    // Backward compat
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
