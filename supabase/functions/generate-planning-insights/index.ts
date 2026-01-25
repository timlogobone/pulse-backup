import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface InsightRequest {
  year: number;
  planned: {
    totalRevenue: number;
    totalSpend: number;
    totalOrders: number;
    totalSessions: number;
    avgRetentionRate: number;
    avgConvRate: number;
    avgApprovalRate: number;
    avgTicket: number;
    avgCpsMedia: number;
    plannedRoas: number;
  };
  executed: {
    totalRevenue: number;
    totalSpend: number;
    totalOrders: number;
    totalSessions: number;
    avgConvRate: number;
    avgApprovalRate: number;
    avgRoas: number;
    monthsWithData: number;
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { year, planned, executed } = (await req.json()) as InsightRequest;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Calculate variances
    const revenueGap = planned.totalRevenue > 0 
      ? ((executed.totalRevenue - planned.totalRevenue) / planned.totalRevenue) * 100 
      : 0;
    const spendGap = planned.totalSpend > 0 
      ? ((executed.totalSpend - planned.totalSpend) / planned.totalSpend) * 100 
      : 0;
    const roasGap = planned.plannedRoas > 0 
      ? ((executed.avgRoas - planned.plannedRoas) / planned.plannedRoas) * 100 
      : 0;

    const formatCurrency = (value: number) => 
      `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const systemPrompt = `Você é um analista financeiro especializado em e-commerce brasileiro.
Analise os dados de planejamento anual e forneça insights estratégicos acionáveis.
Seja direto, específico e quantitativo. Use linguagem profissional em português brasileiro.
Limite cada insight a no máximo 180 caracteres.`;

    const userPrompt = `Analise os dados de planejamento ${year} e forneça 3 insights estruturados:

DADOS DO PLANEJAMENTO ${year}:
- Receita Planejada Total: ${formatCurrency(planned.totalRevenue)}
- Investimento Planejado: ${formatCurrency(planned.totalSpend)}
- ROAS Esperado: ${planned.plannedRoas.toFixed(1)}x
- Taxa de Retenção Média: ${planned.avgRetentionRate.toFixed(1)}%
- Taxa de Conversão Média: ${planned.avgConvRate.toFixed(2)}%
- Taxa de Aprovação Média: ${planned.avgApprovalRate.toFixed(1)}%
- Ticket Médio: ${formatCurrency(planned.avgTicket)}
- CPS Mídia: ${formatCurrency(planned.avgCpsMedia)}

DADOS EXECUTADOS (${executed.monthsWithData} meses com dados):
- Receita Realizada: ${formatCurrency(executed.totalRevenue)}
- Gap vs Planejado: ${revenueGap >= 0 ? "+" : ""}${revenueGap.toFixed(1)}%
- Investimento Realizado: ${formatCurrency(executed.totalSpend)}
- Gap Investimento: ${spendGap >= 0 ? "+" : ""}${spendGap.toFixed(1)}%
- ROAS Atual: ${executed.avgRoas.toFixed(1)}x
- Gap ROAS: ${roasGap >= 0 ? "+" : ""}${roasGap.toFixed(1)}%
- Taxa de Conversão: ${executed.avgConvRate.toFixed(2)}%
- Taxa de Aprovação: ${executed.avgApprovalRate.toFixed(1)}%
- Pedidos Realizados: ${executed.totalOrders.toLocaleString("pt-BR")}
- Sessões: ${executed.totalSessions.toLocaleString("pt-BR")}

Retorne exatamente 3 insights usando a função planning_insights.`;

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
        tools: [
          {
            type: "function",
            function: {
              name: "planning_insights",
              description: "Retorna 3 insights estruturados sobre o planejamento anual",
              parameters: {
                type: "object",
                properties: {
                  diagnosis: {
                    type: "object",
                    description: "Diagnóstico geral do planejamento vs execução",
                    properties: {
                      message: { 
                        type: "string", 
                        description: "Análise do status atual do planejamento (max 180 chars)" 
                      },
                      severity: { 
                        type: "string", 
                        enum: ["low", "medium", "high"],
                        description: "low=on track, medium=atenção, high=crítico" 
                      },
                    },
                    required: ["message", "severity"],
                  },
                  risk: {
                    type: "object",
                    description: "Principal risco identificado",
                    properties: {
                      message: { 
                        type: "string", 
                        description: "Descrição do risco principal (max 180 chars)" 
                      },
                      severity: { 
                        type: "string", 
                        enum: ["low", "medium", "high"],
                        description: "low=monitorar, medium=ação recomendada, high=urgente" 
                      },
                    },
                    required: ["message", "severity"],
                  },
                  priority: {
                    type: "object",
                    description: "Ação prioritária recomendada",
                    properties: {
                      message: { 
                        type: "string", 
                        description: "Recomendação de ação prioritária (max 180 chars)" 
                      },
                      severity: { 
                        type: "string", 
                        enum: ["low", "medium", "high"],
                        description: "low=oportunidade, medium=importante, high=crítico" 
                      },
                    },
                    required: ["message", "severity"],
                  },
                },
                required: ["diagnosis", "risk", "priority"],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "planning_insights" } },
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
    
    // Extract tool call result
    const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      throw new Error("Invalid AI response format");
    }

    const insights = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify(insights), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("generate-planning-insights error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
