import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface DailyInsightRequest {
  year: number;
  month: number;
  currentDay: number;
  daysInMonth: number;
  mtd: {
    revenue: number;
    spend: number;
    sessions: number;
    orders: number;
    roas: number | null;
    cps: number | null;
    convRate: number | null;
    ticket: number | null;
  };
  planned: {
    revenue: number;
    spend: number;
    orders: number;
    sessions: number;
    roas: number;
  } | null;
  weeklyMetrics: Array<{
    week: number;
    revenue: number;
    spend: number;
    roas: number | null;
  }>;
  channels: {
    spendMeta: number;
    spendGoogle: number;
    spendTiktok: number;
    sessionsMeta: number;
    sessionsGoogle: number;
    sessionsOrganic: number;
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload = (await req.json()) as DailyInsightRequest;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const { year, month, currentDay, daysInMonth, mtd, planned, weeklyMetrics, channels } = payload;

    // Calculate gaps and projections
    const daysRemaining = daysInMonth - currentDay;
    const pctMonthComplete = (currentDay / daysInMonth) * 100;
    
    let revenueGap = 0;
    let projectedRevenue = 0;
    let dailyRevenueNeeded = 0;
    
    if (planned && planned.revenue > 0) {
      const proRataTarget = (planned.revenue * currentDay) / daysInMonth;
      revenueGap = mtd.revenue > 0 ? ((mtd.revenue - proRataTarget) / proRataTarget) * 100 : -100;
      const avgDailyRevenue = currentDay > 0 ? mtd.revenue / currentDay : 0;
      projectedRevenue = avgDailyRevenue * daysInMonth;
      const revenueRemaining = planned.revenue - mtd.revenue;
      dailyRevenueNeeded = daysRemaining > 0 ? revenueRemaining / daysRemaining : 0;
    }

    // Channel analysis
    const totalSpend = mtd.spend || 0;
    const metaPct = totalSpend > 0 ? (channels.spendMeta / totalSpend) * 100 : 0;
    const googlePct = totalSpend > 0 ? (channels.spendGoogle / totalSpend) * 100 : 0;
    
    const totalSessions = mtd.sessions || 0;
    const organicPct = totalSessions > 0 ? (channels.sessionsOrganic / totalSessions) * 100 : 0;

    const formatCurrency = (value: number) =>
      `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", 
                        "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

    const systemPrompt = `Você é um analista de performance de e-commerce brasileiro especializado em análise diária.
Analise os dados do mês atual e forneça insights táticos acionáveis.
Seja direto, específico e quantitativo. Use linguagem profissional em português brasileiro.
Limite cada insight a no máximo 180 caracteres.`;

    const weeklyBreakdown = weeklyMetrics
      .filter(w => w.revenue > 0 || w.spend > 0)
      .map(w => `- Semana ${w.week}: Receita ${formatCurrency(w.revenue)}, ROAS ${w.roas?.toFixed(1) || "N/A"}x`)
      .join("\n");

    const userPrompt = `Analise os dados de ${monthNames[month - 1]} ${year} e forneça 3 insights táticos:

CONTEXTO: Dia ${currentDay} de ${daysInMonth} (${pctMonthComplete.toFixed(0)}% do mês)

PERFORMANCE MTD:
- Receita Realizada: ${formatCurrency(mtd.revenue)}
- Meta do Mês: ${planned ? formatCurrency(planned.revenue) : "Não definida"}
- Gap vs Pro-Rata: ${revenueGap >= 0 ? "+" : ""}${revenueGap.toFixed(1)}%
- Projeção de Fechamento: ${formatCurrency(projectedRevenue)}
- Receita Diária Necessária: ${formatCurrency(dailyRevenueNeeded)}
- Investimento MTD: ${formatCurrency(mtd.spend)}
- ROAS: ${mtd.roas?.toFixed(1) || "N/A"}x | Meta: ${planned?.roas?.toFixed(1) || "N/A"}x
- Sessões: ${mtd.sessions.toLocaleString("pt-BR")}
- Taxa de Conversão: ${mtd.convRate?.toFixed(2) || "N/A"}%
- Ticket Médio: ${formatCurrency(mtd.ticket || 0)}
- Pedidos: ${mtd.orders.toLocaleString("pt-BR")}

TENDÊNCIA SEMANAL:
${weeklyBreakdown || "Sem dados semanais disponíveis"}

CANAIS DE INVESTIMENTO:
- Meta Ads: ${metaPct.toFixed(0)}% do spend (${formatCurrency(channels.spendMeta)})
- Google Ads: ${googlePct.toFixed(0)}% do spend (${formatCurrency(channels.spendGoogle)})
- Sessões Orgânicas: ${organicPct.toFixed(0)}% do tráfego

Dias restantes no mês: ${daysRemaining}

Retorne exatamente 3 insights usando a função daily_insights.`;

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
              name: "daily_insights",
              description: "Retorna 3 insights táticos sobre a performance diária do mês",
              parameters: {
                type: "object",
                properties: {
                  diagnosis: {
                    type: "object",
                    description: "Diagnóstico da performance MTD",
                    properties: {
                      message: {
                        type: "string",
                        description: "Análise do status atual do mês (max 180 chars)",
                      },
                      severity: {
                        type: "string",
                        enum: ["low", "medium", "high"],
                        description: "low=on track, medium=atenção, high=crítico",
                      },
                    },
                    required: ["message", "severity"],
                  },
                  risk: {
                    type: "object",
                    description: "Risco de não bater a meta mensal",
                    properties: {
                      message: {
                        type: "string",
                        description: "Projeção e risco de gap (max 180 chars)",
                      },
                      severity: {
                        type: "string",
                        enum: ["low", "medium", "high"],
                        description: "low=tranquilo, medium=atenção, high=crítico",
                      },
                    },
                    required: ["message", "severity"],
                  },
                  priority: {
                    type: "object",
                    description: "Ação prioritária para os próximos dias",
                    properties: {
                      message: {
                        type: "string",
                        description: "Recomendação tática (max 180 chars)",
                      },
                      severity: {
                        type: "string",
                        enum: ["low", "medium", "high"],
                        description: "low=oportunidade, medium=importante, high=urgente",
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
        tool_choice: { type: "function", function: { name: "daily_insights" } },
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

    // Extract tool call result - handle multiple response formats
    let insights;
    
    // Try tool_calls first (expected format)
    const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall?.function?.arguments) {
      try {
        insights = JSON.parse(toolCall.function.arguments);
      } catch (parseError) {
        console.error("Failed to parse tool call arguments:", parseError);
      }
    }
    
    // Fallback: try parsing from content if tool_calls not present
    if (!insights) {
      const content = result.choices?.[0]?.message?.content;
      if (content) {
        try {
          // Try to extract JSON from content
          const jsonMatch = content.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            insights = JSON.parse(jsonMatch[0]);
          }
        } catch (parseError) {
          console.error("Failed to parse content as JSON:", parseError);
        }
      }
    }
    
    // Validate insights structure
    if (!insights || !insights.diagnosis || !insights.risk || !insights.priority) {
      console.error("Invalid insights structure:", JSON.stringify(result, null, 2));
      
      // Return fallback insights
      insights = {
        diagnosis: {
          message: "Análise em processamento. Verifique os dados e tente novamente.",
          severity: "medium" as const,
        },
        risk: {
          message: "Não foi possível calcular riscos. Aguarde e tente novamente.",
          severity: "low" as const,
        },
        priority: {
          message: "Continue monitorando a performance e tente atualizar em alguns minutos.",
          severity: "low" as const,
        },
      };
    }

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
