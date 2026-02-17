import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Segment benchmarks (Brazilian e-commerce references)
const SEGMENT_BENCHMARKS: Record<string, { conv_rate: { low: number; avg: number; high: number }; ticket: { low: number; avg: number; high: number }; roas: { low: number; avg: number; high: number }; cps: { low: number; avg: number; high: number } }> = {
  fashion: { conv_rate: { low: 0.8, avg: 1.3, high: 2.0 }, ticket: { low: 150, avg: 250, high: 400 }, roas: { low: 4, avg: 8, high: 14 }, cps: { low: 0.5, avg: 1.2, high: 2.5 } },
  beauty: { conv_rate: { low: 1.0, avg: 1.8, high: 3.0 }, ticket: { low: 80, avg: 150, high: 250 }, roas: { low: 5, avg: 10, high: 18 }, cps: { low: 0.3, avg: 0.8, high: 1.8 } },
  electronics: { conv_rate: { low: 0.5, avg: 1.0, high: 1.8 }, ticket: { low: 300, avg: 600, high: 1200 }, roas: { low: 3, avg: 6, high: 12 }, cps: { low: 0.8, avg: 1.5, high: 3.0 } },
  food: { conv_rate: { low: 1.2, avg: 2.2, high: 3.5 }, ticket: { low: 60, avg: 120, high: 200 }, roas: { low: 4, avg: 8, high: 15 }, cps: { low: 0.2, avg: 0.6, high: 1.2 } },
  health: { conv_rate: { low: 1.0, avg: 1.8, high: 2.8 }, ticket: { low: 100, avg: 180, high: 300 }, roas: { low: 5, avg: 9, high: 16 }, cps: { low: 0.3, avg: 0.8, high: 1.5 } },
  home: { conv_rate: { low: 0.6, avg: 1.2, high: 2.0 }, ticket: { low: 200, avg: 400, high: 800 }, roas: { low: 3, avg: 7, high: 13 }, cps: { low: 0.6, avg: 1.3, high: 2.5 } },
  pets: { conv_rate: { low: 1.2, avg: 2.0, high: 3.2 }, ticket: { low: 80, avg: 150, high: 250 }, roas: { low: 5, avg: 10, high: 16 }, cps: { low: 0.3, avg: 0.7, high: 1.5 } },
  sports: { conv_rate: { low: 0.7, avg: 1.3, high: 2.2 }, ticket: { low: 150, avg: 280, high: 500 }, roas: { low: 4, avg: 8, high: 14 }, cps: { low: 0.5, avg: 1.0, high: 2.0 } },
  kids: { conv_rate: { low: 0.8, avg: 1.5, high: 2.5 }, ticket: { low: 100, avg: 200, high: 350 }, roas: { low: 4, avg: 8, high: 14 }, cps: { low: 0.4, avg: 0.9, high: 1.8 } },
  jewelry: { conv_rate: { low: 0.5, avg: 1.0, high: 1.8 }, ticket: { low: 200, avg: 500, high: 1500 }, roas: { low: 3, avg: 7, high: 14 }, cps: { low: 0.6, avg: 1.5, high: 3.0 } },
  auto: { conv_rate: { low: 0.6, avg: 1.1, high: 1.8 }, ticket: { low: 120, avg: 250, high: 600 }, roas: { low: 4, avg: 7, high: 12 }, cps: { low: 0.5, avg: 1.2, high: 2.5 } },
  general: { conv_rate: { low: 0.8, avg: 1.4, high: 2.2 }, ticket: { low: 120, avg: 220, high: 400 }, roas: { low: 4, avg: 8, high: 14 }, cps: { low: 0.5, avg: 1.0, high: 2.0 } },
};

interface MonthlyData {
  month: number;
  revenue_captured: number;
  revenue_billed: number;
  spend_total: number;
  sessions_total: number;
  orders_captured: number;
  ticket: number;
  conv_rate: number;
  retention_rate: number;
  approval_rate: number;
  cps_media: number;
  roas: number;
}

interface InsightRequest {
  year: number;
  segment: string;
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
  plannedMonthly: MonthlyData[];
  historical: {
    year: number;
    totalRevenue: number;
    totalSpend: number;
    totalOrders: number;
    totalSessions: number;
    avgRetentionRate: number;
    avgConvRate: number;
    avgTicket: number;
    roas: number;
  } | null;
  historicalMonthly: MonthlyData[] | null;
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

const MONTH_NAMES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as InsightRequest;
    const { year, segment, planned, plannedMonthly, historical, historicalMonthly, executed } = body;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const bench = SEGMENT_BENCHMARKS[segment] || SEGMENT_BENCHMARKS.general;

    const formatCurrency = (value: number) =>
      `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

    const pct = (a: number, b: number) => b > 0 ? (((a - b) / b) * 100).toFixed(1) : "N/A";

    // Build YoY comparison section
    let yoySection = "";
    let waterfallSection = "";
    if (historical) {
      const revGrowth = pct(planned.totalRevenue, historical.totalRevenue);
      const spendGrowth = pct(planned.totalSpend, historical.totalSpend);
      const ordersGrowth = pct(planned.totalOrders, historical.totalOrders);
      const sessionsGrowth = pct(planned.totalSessions, historical.totalSessions);

      yoySection = `
COMPARATIVO ANO A ANO (Planejado ${year} vs Planejado ${year - 1}):
- Receita: ${formatCurrency(planned.totalRevenue)} vs ${formatCurrency(historical.totalRevenue)} (${revGrowth}%)
- Investimento: ${formatCurrency(planned.totalSpend)} vs ${formatCurrency(historical.totalSpend)} (${spendGrowth}%)
- Pedidos: ${planned.totalOrders.toLocaleString("pt-BR")} vs ${historical.totalOrders.toLocaleString("pt-BR")} (${ordersGrowth}%)
- Sessões: ${planned.totalSessions.toLocaleString("pt-BR")} vs ${historical.totalSessions.toLocaleString("pt-BR")} (${sessionsGrowth}%)
- ROAS: ${planned.plannedRoas.toFixed(1)}x vs ${historical.roas.toFixed(1)}x
- Ticket: ${formatCurrency(planned.avgTicket)} vs ${formatCurrency(historical.avgTicket)}
- Conversão: ${planned.avgConvRate.toFixed(2)}% vs ${historical.avgConvRate.toFixed(2)}%
- Retenção: ${planned.avgRetentionRate.toFixed(1)}% vs ${historical.avgRetentionRate.toFixed(1)}%`;

      // Waterfall decomposition: isolate the impact of each driver on revenue delta
      const S0 = historical.totalSessions;
      const C0 = historical.avgConvRate / 100;
      const T0 = historical.avgTicket;
      const S1 = planned.totalSessions;
      const C1 = planned.avgConvRate / 100;
      const T1 = planned.avgTicket;

      const deltaTotal = planned.totalRevenue - historical.totalRevenue;
      const impactSessions = (S1 - S0) * C0 * T0;
      const impactConversion = S0 * (C1 - C0) * T0;
      const impactTicket = S0 * C0 * (T1 - T0);
      const residual = deltaTotal - impactSessions - impactConversion - impactTicket;

      const pctOf = (v: number) => deltaTotal !== 0 ? ((v / deltaTotal) * 100).toFixed(1) : "0";

      waterfallSection = `
DECOMPOSIÇÃO WATERFALL DO CRESCIMENTO (de onde vem o delta de receita):
- Delta Total de Receita: ${formatCurrency(deltaTotal)}
- Impacto Sessões (Volume): ${formatCurrency(impactSessions)} (${pctOf(impactSessions)}% do delta)
- Impacto Conversão (Eficiência): ${formatCurrency(impactConversion)} (${pctOf(impactConversion)}% do delta)
- Impacto Ticket (Valor): ${formatCurrency(impactTicket)} (${pctOf(impactTicket)}% do delta)
- Residual (interações cruzadas): ${formatCurrency(residual)} (${pctOf(residual)}% do delta)
- Driver Dominante: ${Math.abs(impactSessions) >= Math.abs(impactConversion) && Math.abs(impactSessions) >= Math.abs(impactTicket) ? "VOLUME (Sessões)" : Math.abs(impactConversion) >= Math.abs(impactTicket) ? "EFICIÊNCIA (Conversão)" : "VALOR (Ticket)"}`;
    }

    // Build monthly seasonality section
    let monthlySection = "";
    if (plannedMonthly && plannedMonthly.length > 0) {
      const totalRev = plannedMonthly.reduce((s, m) => s + m.revenue_captured, 0);
      const lines = plannedMonthly.map((m) => {
        const peso = totalRev > 0 ? ((m.revenue_captured / totalRev) * 100).toFixed(1) : "0";
        const histMonth = historicalMonthly?.find((h) => h.month === m.month);
        const yoyMonthGrowth = histMonth && histMonth.revenue_captured > 0
          ? ` (YoY: ${pct(m.revenue_captured, histMonth.revenue_captured)}%)`
          : "";
        return `  ${MONTH_NAMES[m.month - 1]}: Receita ${formatCurrency(m.revenue_captured)} (${peso}% do ano) | Invest ${formatCurrency(m.spend_total)} | ROAS ${m.roas}x | Conv ${m.conv_rate}% | Ret ${m.retention_rate}%${yoyMonthGrowth}`;
      });
      monthlySection = `
DISTRIBUIÇÃO MENSAL PLANEJADA:
${lines.join("\n")}`;
    }

    // Build benchmark section
    const benchSection = `
BENCHMARKS DO SEGMENTO "${segment.toUpperCase()}":
- Taxa Conversão: Baixo ${bench.conv_rate.low}% | Médio ${bench.conv_rate.avg}% | Alto ${bench.conv_rate.high}%
- Ticket Médio: Baixo ${formatCurrency(bench.ticket.low)} | Médio ${formatCurrency(bench.ticket.avg)} | Alto ${formatCurrency(bench.ticket.high)}
- ROAS: Baixo ${bench.roas.low}x | Médio ${bench.roas.avg}x | Alto ${bench.roas.high}x
- CPS: Baixo ${formatCurrency(bench.cps.low)} | Médio ${formatCurrency(bench.cps.avg)} | Alto ${formatCurrency(bench.cps.high)}`;

    // Executed section
    let executedSection = "";
    if (executed.monthsWithData > 0) {
      const execRevenueGap = pct(executed.totalRevenue, planned.totalRevenue);
      executedSection = `
EXECUÇÃO PARCIAL (${executed.monthsWithData} meses com dados):
- Receita Realizada: ${formatCurrency(executed.totalRevenue)} (${execRevenueGap}% do plano total)
- Investimento Realizado: ${formatCurrency(executed.totalSpend)}
- ROAS Atual: ${executed.avgRoas.toFixed(1)}x
- Conversão Atual: ${executed.avgConvRate.toFixed(2)}%
- Aprovação Atual: ${executed.avgApprovalRate.toFixed(1)}%`;
    }

    const systemPrompt = `Você é um Head de Growth e Planejamento Estratégico de e-commerce brasileiro.
Sua função é analisar a QUALIDADE e VIABILIDADE do planejamento anual, priorizando:
1. Decomposição Waterfall do crescimento: identificar se o delta de receita vem de Volume (sessões), Eficiência (conversão) ou Valor (ticket)
2. Comparação com o histórico do ano anterior (é o referencial mais importante)
3. Benchmarks do segmento (referencial secundário de mercado)
4. Coerência interna dos drivers (sazonalidade, relação entre métricas)

REGRAS:
- Seja direto e quantitativo. Cite números específicos.
- Na análise de diagnóstico, SEMPRE mencione a decomposição waterfall: qual driver puxa o crescimento e se é saudável.
- Foque em gaps de viabilidade: onde o plano é otimista/conservador demais.
- Identifique alavancas reais vs crescimento forçado.
- Se houver dados executados, mencione brevemente se o pace confirma ou contradiz o plano.
- Cada insight deve ter no máximo 200 caracteres.
- Use português brasileiro profissional.`;

    const userPrompt = `Analise a qualidade do planejamento ${year} para uma loja do segmento "${segment}" e forneça 3 insights usando a função planning_insights.

TOTAIS DO PLANEJAMENTO ${year}:
- Receita Captada: ${formatCurrency(planned.totalRevenue)}
- Investimento Total: ${formatCurrency(planned.totalSpend)}
- ROAS Planejado: ${planned.plannedRoas.toFixed(1)}x
- AdCost: ${planned.totalRevenue > 0 ? ((planned.totalSpend / planned.totalRevenue) * 100).toFixed(1) : "0"}%
- Pedidos: ${planned.totalOrders.toLocaleString("pt-BR")}
- Sessões: ${planned.totalSessions.toLocaleString("pt-BR")}
- Ticket Médio: ${formatCurrency(planned.avgTicket)}
- Conversão Média: ${planned.avgConvRate.toFixed(2)}%
- Retenção Média: ${planned.avgRetentionRate.toFixed(1)}%
- Aprovação Média: ${planned.avgApprovalRate.toFixed(1)}%
- CPS Mídia: ${formatCurrency(planned.avgCpsMedia)}
${yoySection}
${waterfallSection}
${monthlySection}
${benchSection}
${executedSection}

CRITÉRIOS DE ANÁLISE (prioridade):
1. DECOMPOSIÇÃO DO CRESCIMENTO: O delta de receita é puxado por Volume (sessões), Eficiência (conversão) ou Valor (ticket)? O driver dominante é sustentável? Crescimento saudável combina volume + eficiência.
2. O crescimento planejado em relação ao ano anterior é sustentável? Se depende majoritariamente de um único driver, qual é o risco?
3. Os drivers estão coerentes com o benchmark do segmento? Há algum muito acima ou abaixo do esperado?
4. A sazonalidade mensal faz sentido? Há concentração excessiva de receita em poucos meses?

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
              description: "Retorna 3 insights estruturados sobre a qualidade do planejamento anual",
              parameters: {
                type: "object",
                properties: {
                  diagnosis: {
                    type: "object",
                    description: "Diagnóstico da qualidade do plano: viabilidade do crescimento vs ano anterior e coerência dos drivers com o segmento",
                    properties: {
                      message: {
                        type: "string",
                        description: "Análise da viabilidade do planejamento considerando histórico e benchmark (max 200 chars)",
                      },
                      severity: {
                        type: "string",
                        enum: ["low", "medium", "high"],
                        description: "low=plano sólido e viável, medium=pontos de atenção, high=metas irrealistas ou gaps críticos",
                      },
                    },
                    required: ["message", "severity"],
                  },
                  risk: {
                    type: "object",
                    description: "Principal risco ou fragilidade do plano: driver fora do benchmark, dependência excessiva de um fator, ou sazonalidade concentrada",
                    properties: {
                      message: {
                        type: "string",
                        description: "O maior risco de execução identificado no planejamento (max 200 chars)",
                      },
                      severity: {
                        type: "string",
                        enum: ["low", "medium", "high"],
                        description: "low=risco controlável, medium=requer plano B, high=ameaça ao atingimento anual",
                      },
                    },
                    required: ["message", "severity"],
                  },
                  priority: {
                    type: "object",
                    description: "Ação prioritária para fortalecer o plano: ajuste de driver, rebalanceamento de sazonalidade, ou oportunidade detectada",
                    properties: {
                      message: {
                        type: "string",
                        description: "Recomendação tática para melhorar o planejamento (max 200 chars)",
                      },
                      severity: {
                        type: "string",
                        enum: ["low", "medium", "high"],
                        description: "low=oportunidade incremental, medium=alavanca importante, high=ajuste urgente necessário",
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
