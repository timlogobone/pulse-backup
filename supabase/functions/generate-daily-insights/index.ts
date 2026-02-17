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
  accountName?: string;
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

    const { year, month, currentDay, daysInMonth, mtd, planned, weeklyMetrics, channels, accountName } = payload;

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

    // Lever analysis
    let bottleneck = "Não identificado";
    if (planned && planned.revenue > 0) {
      const proRata = currentDay / daysInMonth;
      const gaps: Array<{lever: string; gap: number}> = [];
      if (planned.sessions > 0) gaps.push({ lever: "Tráfego (Sessões)", gap: ((mtd.sessions - planned.sessions * proRata) / (planned.sessions * proRata)) * 100 });
      if ((planned as any).conv_rate > 0 && mtd.convRate) gaps.push({ lever: "Conversão", gap: ((mtd.convRate - (planned as any).conv_rate) / (planned as any).conv_rate) * 100 });
      if ((planned as any).ticket > 0 && mtd.ticket) gaps.push({ lever: "Ticket Médio", gap: ((mtd.ticket - (planned as any).ticket) / (planned as any).ticket) * 100 });
      if (planned.spend > 0) gaps.push({ lever: "Investimento", gap: ((mtd.spend - planned.spend * proRata) / (planned.spend * proRata)) * 100 });
      const worst = gaps.filter(g => g.gap < 0).sort((a, b) => a.gap - b.gap);
      if (worst.length > 0) bottleneck = `${worst[0].lever} (${worst[0].gap.toFixed(0)}% abaixo do ideal)`;
    }

    const totalSpend = mtd.spend || 0;
    const metaPct = totalSpend > 0 ? (channels.spendMeta / totalSpend) * 100 : 0;
    const googlePct = totalSpend > 0 ? (channels.spendGoogle / totalSpend) * 100 : 0;
    const totalSessions = mtd.sessions || 0;
    const organicPct = totalSessions > 0 ? (channels.sessionsOrganic / totalSessions) * 100 : 0;

    const formatCurrency = (value: number) =>
      `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", 
                        "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

    const acctLabel = accountName ? `${accountName} — ` : "";

    const systemPrompt = `Você é o COO (Chief Operating Officer) de e-commerce da conta "${accountName || "Conta"}".
Seu papel: fornecer missões diárias acionáveis com impacto estimado.
Regras:
- Cada missão deve ter: AÇÃO (verbo imperativo) + MOTIVO (evidência numérica) + IMPACTO ESPERADO (estimativa).
- Máximo 3 missões, priorizadas pelo impacto financeiro.
- Cite números reais do payload. Nunca invente dados.
- Linguagem direta, profissional, português brasileiro.
- Considere o gargalo principal (alavanca): ${bottleneck}.
- Limite cada insight a no máximo 250 caracteres.`;

    const weeklyBreakdown = weeklyMetrics
      .filter(w => w.revenue > 0 || w.spend > 0)
      .map(w => `- Semana ${w.week}: Receita ${formatCurrency(w.revenue)}, ROAS ${w.roas?.toFixed(1) || "N/A"}x`)
      .join("\n");

    const userPrompt = `${acctLabel}${monthNames[month - 1]} ${year} — Controle Diário (Dia ${currentDay}/${daysInMonth})

PERFORMANCE MTD:
- Receita: ${formatCurrency(mtd.revenue)} | Meta: ${planned ? formatCurrency(planned.revenue) : "N/D"}
- Gap vs Pro-Rata: ${revenueGap >= 0 ? "+" : ""}${revenueGap.toFixed(1)}%
- Projeção: ${formatCurrency(projectedRevenue)}
- Fat. Diário Necessário: ${formatCurrency(dailyRevenueNeeded)}
- Investimento: ${formatCurrency(mtd.spend)} | Meta: ${planned ? formatCurrency(planned.spend) : "N/D"}
- ROAS: ${mtd.roas?.toFixed(1) || "N/A"}x | Meta: ${planned?.roas?.toFixed(1) || "N/A"}x
- Sessões: ${mtd.sessions.toLocaleString("pt-BR")} | Meta: ${planned ? planned.sessions.toLocaleString("pt-BR") : "N/D"}
- Conversão: ${mtd.convRate?.toFixed(2) || "N/A"}%
- Ticket: ${formatCurrency(mtd.ticket || 0)}
- Pedidos: ${mtd.orders.toLocaleString("pt-BR")}

GARGALO PRINCIPAL: ${bottleneck}

TENDÊNCIA SEMANAL:
${weeklyBreakdown || "Sem dados"}

CANAIS:
- Meta Ads: ${metaPct.toFixed(0)}% spend (${formatCurrency(channels.spendMeta)})
- Google Ads: ${googlePct.toFixed(0)}% spend (${formatCurrency(channels.spendGoogle)})
- Orgânico: ${organicPct.toFixed(0)}% sessões

Dias restantes: ${daysRemaining}

Forneça:
1. DIAGNÓSTICO: status do mês com evidência numérica e trade-off principal
2. RISCO: projeção quantitativa e cenário de não-ação
3. MISSÃO PRIORITÁRIA: ação específica com impacto estimado em R$

Use a função daily_insights.`;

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
              description: "Retorna diagnóstico COO com missões acionáveis",
              parameters: {
                type: "object",
                properties: {
                  diagnosis: {
                    type: "object",
                    description: "Diagnóstico do status do mês com evidência numérica",
                    properties: {
                      message: {
                        type: "string",
                        description: "Status + evidência + trade-off (max 250 chars)",
                      },
                      severity: {
                        type: "string",
                        enum: ["low", "medium", "high"],
                      },
                    },
                    required: ["message", "severity"],
                  },
                  risk: {
                    type: "object",
                    description: "Risco quantitativo e cenário de não-ação",
                    properties: {
                      message: {
                        type: "string",
                        description: "Projeção + consequência de inação (max 250 chars)",
                      },
                      severity: {
                        type: "string",
                        enum: ["low", "medium", "high"],
                      },
                    },
                    required: ["message", "severity"],
                  },
                  priority: {
                    type: "object",
                    description: "Missão prioritária: AÇÃO + MOTIVO + IMPACTO em R$",
                    properties: {
                      message: {
                        type: "string",
                        description: "Verbo imperativo + evidência + impacto estimado (max 250 chars)",
                      },
                      severity: {
                        type: "string",
                        enum: ["low", "medium", "high"],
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
    
    if (!insights || !insights.diagnosis || !insights.risk || !insights.priority) {
      console.error("Invalid insights structure:", JSON.stringify(result, null, 2));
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
