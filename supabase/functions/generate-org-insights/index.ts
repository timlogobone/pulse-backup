import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const formatCurrency = (value: number) =>
  `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload = await req.json();
    const { accounts, consolidated, orgName, isAgency } = payload;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const entityLabel = isAgency ? "clientes" : "lojas";

    // Build accounts summary
    const criticalAccounts = (accounts || [])
      .filter((a: any) => a.riskStatus === "critical")
      .slice(0, 5);

    const warningAccounts = (accounts || [])
      .filter((a: any) => a.riskStatus === "warning")
      .slice(0, 5);

    const topAccounts = (accounts || []).slice(0, 5);

    const accountsSummary = topAccounts
      .map(
        (a: any) =>
          `- ${a.name}: Receita ${formatCurrency(a.revenue)}, ROAS ${a.roas.toFixed(1)}x, Δ% ${a.revenueChange !== null ? a.revenueChange.toFixed(1) + "%" : "N/A"}, Status: ${a.riskStatus}`
      )
      .join("\n");

    const criticalSummary = criticalAccounts.length > 0
      ? criticalAccounts.map((a: any) => `- ${a.name}: ${a.revenueChange !== null ? "Δ " + a.revenueChange.toFixed(1) + "%" : ""} ROAS ${a.roas.toFixed(1)}x`).join("\n")
      : "Nenhuma conta em estado crítico.";

    const systemPrompt = `Você é o Head de Growth de uma ${isAgency ? "agência de performance" : "operação de e-commerce"} chamada "${orgName}".
Analise os dados consolidados de ${(accounts || []).length} ${entityLabel} e forneça insights estratégicos cross-account.
Seja direto, específico e quantitativo. Use português brasileiro.
Cada insight deve ter no máximo 200 caracteres.`;

    const userPrompt = `DADOS CONSOLIDADOS (últimos 30 dias):
- Receita total: ${formatCurrency(consolidated.totalRevenue)}
- Investimento total: ${formatCurrency(consolidated.totalSpend)}
- Pedidos: ${consolidated.totalOrders}
- Ticket médio: ${formatCurrency(consolidated.avgTicket)}
- ROAS médio: ${consolidated.avgRoas.toFixed(1)}x
- Δ Receita vs período anterior: ${consolidated.prevTotalRevenue > 0 ? (((consolidated.totalRevenue - consolidated.prevTotalRevenue) / consolidated.prevTotalRevenue) * 100).toFixed(1) + "%" : "N/A"}

TOP ${entityLabel.toUpperCase()}:
${accountsSummary}

${entityLabel.toUpperCase()} EM ESTADO CRÍTICO:
${criticalSummary}

Forneça a análise usando a função org_insights.`;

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
              name: "org_insights",
              description: "Retorna insights estratégicos cross-account da organização",
              parameters: {
                type: "object",
                properties: {
                  opportunities: {
                    type: "array",
                    description: "Top 3 oportunidades com impacto estimado",
                    items: {
                      type: "object",
                      properties: {
                        message: { type: "string", description: "Insight (max 200 chars)" },
                        impact: { type: "string", enum: ["low", "medium", "high"] },
                        accountName: { type: "string", description: "Conta relacionada (se aplicável)" },
                      },
                      required: ["message", "impact"],
                    },
                  },
                  risks: {
                    type: "array",
                    description: "Top 3 riscos com urgência",
                    items: {
                      type: "object",
                      properties: {
                        message: { type: "string", description: "Risco (max 200 chars)" },
                        urgency: { type: "string", enum: ["low", "medium", "high"] },
                        accountName: { type: "string", description: "Conta relacionada (se aplicável)" },
                      },
                      required: ["message", "urgency"],
                    },
                  },
                  summary: {
                    type: "string",
                    description: "Resumo executivo em 1-2 frases (max 300 chars)",
                  },
                },
                required: ["opportunities", "risks", "summary"],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "org_insights" } },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
      if (response.status === 429 || response.status === 402) {
        return new Response(
          JSON.stringify({ error: response.status === 429 ? "Rate limit exceeded" : "Payment required" }),
          { status: response.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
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
      } catch {
        console.error("Failed to parse tool call arguments");
      }
    }

    if (!insights) {
      const content = result.choices?.[0]?.message?.content;
      if (content) {
        try {
          const jsonMatch = content.match(/\{[\s\S]*\}/);
          if (jsonMatch) insights = JSON.parse(jsonMatch[0]);
        } catch {
          console.error("Failed to parse content as JSON");
        }
      }
    }

    if (!insights || !insights.opportunities || !insights.risks) {
      insights = {
        opportunities: [
          { message: "Analise as contas com maior potencial de crescimento de ROAS.", impact: "medium" },
          { message: "Identifique contas com ticket médio abaixo da média para ações de upsell.", impact: "medium" },
          { message: "Revise a alocação de investimento entre contas.", impact: "low" },
        ],
        risks: [
          { message: "Monitore contas com queda de receita significativa.", urgency: "medium" },
          { message: "Verifique integrações com erros de sincronização.", urgency: "high" },
          { message: "Atenção a contas com ROAS abaixo de 1.0.", urgency: "high" },
        ],
        summary: "Continue monitorando a performance consolidada e priorize ações nas contas críticas.",
      };
    }

    return new Response(JSON.stringify(insights), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("generate-org-insights error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
