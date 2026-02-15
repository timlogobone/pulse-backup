import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type InsightContext = "sales" | "traffic" | "overview" | "monthly-trends";

// Segment labels mapping
const SEGMENT_LABELS: Record<string, string> = {
  fashion: "Moda e Acessórios",
  beauty: "Beleza e Cosméticos",
  electronics: "Eletrônicos",
  home: "Casa e Decoração",
  food: "Alimentos e Bebidas",
  health: "Saúde e Suplementos",
  sports: "Esportes e Fitness",
  kids: "Infantil e Bebê",
  pet: "Pet Shop",
  books: "Livros e Papelaria",
  auto: "Automotivo",
  other: "E-commerce Geral",
};

interface ContextualInsightRequest {
  context: InsightContext;
  accountName?: string;
  year: number;
  month: number;
  currentDay: number;
  daysInMonth: number;
  segment?: string;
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
  contextData?: {
    // Sales context
    topProducts?: Array<{ name: string; revenue: number; qty: number }>;
    topCategories?: Array<{ name: string; revenue: number; pct: number }>;
    avgProductPrice?: number;
    pendingOrders?: number;
    paymentApproval?: Array<{ method: string; approvalRate: number; orders: number }>;
    categoryConcentration?: Array<{ name: string; pct: number }>;
    bestWeekday?: { day: string; revenue: number } | null;
    worstWeekday?: { day: string; revenue: number } | null;
    // Traffic context
    funnelRates?: {
      viewToCart: number;
      cartToCheckout: number;
      checkoutToPurchase: number;
      overallConversion: number;
    };
    channelDistribution?: Array<{ channel: string; sessions: number; pct: number }>;
    bounceRate?: number;
    cpsGeral?: number;
    cpsMeta?: number;
    cpsGoogle?: number;
    organicVsPaidRatio?: number;
    // Monthly trends context
    currentMonthVsAvg?: number;
    trend3m?: number;
    bestMonth?: { month: string; revenue: number };
    worstMonth?: { month: string; revenue: number };
    seasonality?: string;
  };
}

const monthNames = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

const formatCurrency = (value: number) =>
  `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function buildContextPrompt(payload: ContextualInsightRequest): { system: string; user: string } {
  const { context, accountName, year, month, currentDay, daysInMonth, mtd, planned, contextData, segment } = payload;
  const segmentLabel = SEGMENT_LABELS[segment || "fashion"] || SEGMENT_LABELS.fashion;
  
  const daysRemaining = daysInMonth - currentDay;
  const pctMonthComplete = (currentDay / daysInMonth) * 100;
  
  // Calculate gaps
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

  const storeHeader = accountName ? `LOJA: ${accountName}\n` : "";
  const baseContext = `${storeHeader}CONTEXTO: ${monthNames[month - 1]} ${year}, Dia ${currentDay} de ${daysInMonth} (${pctMonthComplete.toFixed(0)}% do mês)

PERFORMANCE MTD:
- Receita: ${formatCurrency(mtd.revenue)}
- Meta: ${planned ? formatCurrency(planned.revenue) : "Não definida"}
- Gap vs Pro-Rata: ${revenueGap >= 0 ? "+" : ""}${revenueGap.toFixed(1)}%
- Projeção: ${formatCurrency(projectedRevenue)}
- Pedidos: ${mtd.orders.toLocaleString("pt-BR")}
- Ticket Médio: ${mtd.ticket ? formatCurrency(mtd.ticket) : "N/A"}
- Taxa de Conversão: ${mtd.convRate?.toFixed(2) || "N/A"}%
- ROAS: ${mtd.roas?.toFixed(1) || "N/A"}x${planned?.roas ? ` (meta: ${planned.roas.toFixed(1)}x)` : ""}
- Dias restantes: ${daysRemaining}
${dailyRevenueNeeded > 0 ? `- Receita diária necessária: ${formatCurrency(dailyRevenueNeeded)}` : ""}`;

  let contextSpecific = "";
  let diagnosisFocus = "";
  let riskFocus = "";
  let priorityFocus = "";

  switch (context) {
    case "sales":
      diagnosisFocus = "performance de vendas (receita, ticket médio, produtos vendidos, aprovação de pagamento)";
      riskFocus = "gap vs meta de vendas, projeção de fechamento e gargalos de aprovação";
      priorityFocus = "otimização de categorias, produtos, métodos de pagamento e dias da semana";
      
      if (contextData?.topCategories?.length) {
        const topCats = contextData.topCategories.slice(0, 3)
          .map(c => `${c.name}: ${formatCurrency(c.revenue)} (${c.pct.toFixed(1)}%)`)
          .join("\n");
        contextSpecific += `\n\nTOP CATEGORIAS:\n${topCats}`;
      }
      if (contextData?.categoryConcentration?.length) {
        const top1 = contextData.categoryConcentration[0];
        const top3Sum = contextData.categoryConcentration.reduce((s, c) => s + c.pct, 0);
        contextSpecific += `\n\nCONCENTRAÇÃO: Top 1 = ${top1.pct.toFixed(1)}%, Top 3 = ${top3Sum.toFixed(1)}%`;
      }
      if (contextData?.topProducts?.length) {
        const topProds = contextData.topProducts.slice(0, 5)
          .map(p => `${p.name}: ${p.qty} un, ${formatCurrency(p.revenue)}`)
          .join("\n");
        contextSpecific += `\n\nTOP PRODUTOS:\n${topProds}`;
      }
      if (contextData?.paymentApproval?.length) {
        const approvals = contextData.paymentApproval
          .map(p => `${p.method}: ${p.approvalRate.toFixed(1)}% aprovação (${p.orders} pedidos)`)
          .join("\n");
        contextSpecific += `\n\nAPROVAÇÃO POR PAGAMENTO:\n${approvals}`;
      }
      if (contextData?.bestWeekday) {
        contextSpecific += `\n\nMELHOR DIA DA SEMANA: ${contextData.bestWeekday.day} (${formatCurrency(contextData.bestWeekday.revenue)})`;
      }
      if (contextData?.worstWeekday) {
        contextSpecific += `\nPIOR DIA DA SEMANA: ${contextData.worstWeekday.day} (${formatCurrency(contextData.worstWeekday.revenue)})`;
      }
      if (contextData?.pendingOrders) {
        contextSpecific += `\n\nPedidos pendentes aprovação: ${contextData.pendingOrders}`;
      }
      if (contextData?.avgProductPrice) {
        contextSpecific += `\nPreço médio de produto: ${formatCurrency(contextData.avgProductPrice)}`;
      }
      break;

    case "traffic":
      diagnosisFocus = "qualidade do tráfego (sessões, conversão, taxa de rejeição, CPS por canal)";
      riskFocus = "gargalos no funil de conversão e ineficiência de investimento";
      priorityFocus = "melhoria da taxa de conversão, otimização de canais e redução de CPS";
      
      if (contextData?.funnelRates) {
        const f = contextData.funnelRates;
        // Find the worst step
        const steps = [
          { name: "View → Cart", rate: f.viewToCart },
          { name: "Cart → Checkout", rate: f.cartToCheckout },
          { name: "Checkout → Compra", rate: f.checkoutToPurchase },
        ].filter(s => s.rate > 0);
        const bottleneck = steps.sort((a, b) => a.rate - b.rate)[0];
        
        contextSpecific += `\n\nFUNIL DE CONVERSÃO:
- View → Cart: ${f.viewToCart.toFixed(1)}%
- Cart → Checkout: ${f.cartToCheckout.toFixed(1)}%
- Checkout → Compra: ${f.checkoutToPurchase.toFixed(1)}%
- Conversão Geral: ${f.overallConversion.toFixed(2)}%
- GARGALO PRINCIPAL: ${bottleneck ? `${bottleneck.name} (${bottleneck.rate.toFixed(1)}%)` : "N/A"}`;
      }
      if (contextData?.channelDistribution?.length) {
        const channels = contextData.channelDistribution.slice(0, 5)
          .map(c => `${c.channel}: ${c.sessions.toLocaleString("pt-BR")} sessões (${c.pct.toFixed(1)}%)`)
          .join("\n");
        contextSpecific += `\n\nCANAIS DE TRÁFEGO:\n${channels}`;
      }
      if (contextData?.bounceRate !== undefined) {
        contextSpecific += `\n\nTaxa de Rejeição: ${contextData.bounceRate.toFixed(1)}%`;
      }
      // CPS data
      if (contextData?.cpsGeral !== undefined && contextData.cpsGeral > 0) {
        contextSpecific += `\n\nCUSTO POR SESSÃO (CPS):
- CPS Geral: R$ ${contextData.cpsGeral.toFixed(2)}`;
        if (contextData?.cpsMeta && contextData.cpsMeta > 0) {
          contextSpecific += `\n- CPS Meta: R$ ${contextData.cpsMeta.toFixed(2)}`;
        }
        if (contextData?.cpsGoogle && contextData.cpsGoogle > 0) {
          contextSpecific += `\n- CPS Google: R$ ${contextData.cpsGoogle.toFixed(2)}`;
        }
      }
      // Organic vs Paid
      if (contextData?.organicVsPaidRatio !== undefined && contextData.organicVsPaidRatio > 0) {
        contextSpecific += `\n\nRATIO ORGÂNICO/PAGO: ${contextData.organicVsPaidRatio.toFixed(2)}x`;
      }
      break;

    case "overview":
      diagnosisFocus = "visão consolidada de todos os KPIs (vendas, tráfego, mídia)";
      riskFocus = "risco consolidado considerando todas as métricas";
      priorityFocus = "ação prioritária global para melhorar performance";
      
      contextSpecific += `\n\nEFICIÊNCIA:
- CPS: ${mtd.cps ? formatCurrency(mtd.cps) : "N/A"}
- Sessões: ${mtd.sessions.toLocaleString("pt-BR")}
- Investimento: ${formatCurrency(mtd.spend)}`;
      break;

    case "monthly-trends":
      diagnosisFocus = "padrões do período de 12 meses — cite meses específicos com picos/vales de receita, ROAS, conversão e sessões";
      riskFocus = "tendências negativas, volatilidade excessiva e riscos pro próximo trimestre — cite meses e métricas";
      priorityFocus = "oportunidades com alavancas claras (tráfego, conversão, ticket) e recomendação de metas para o próximo mês";
      
      if (contextData?.currentMonthVsAvg !== undefined) {
        const sign = contextData.currentMonthVsAvg >= 0 ? "+" : "";
        contextSpecific += `\n\nANÁLISE HISTÓRICA:
- Mês atual vs Média 12M: ${sign}${contextData.currentMonthVsAvg.toFixed(1)}%`;
      }
      if (contextData?.trend3m !== undefined) {
        const trendSign = contextData.trend3m >= 0 ? "+" : "";
        contextSpecific += `\n- Tendência últimos 3 meses: ${trendSign}${contextData.trend3m.toFixed(1)}% ao mês`;
      }
      if (contextData?.bestMonth) {
        contextSpecific += `\n- Melhor mês: ${contextData.bestMonth.month} (${formatCurrency(contextData.bestMonth.revenue)})`;
      }
      if (contextData?.worstMonth) {
        contextSpecific += `\n- Pior mês: ${contextData.worstMonth.month} (${formatCurrency(contextData.worstMonth.revenue)})`;
      }
      if (contextData?.seasonality) {
        contextSpecific += `\n- Sazonalidade e detalhes: ${contextData.seasonality}`;
      }
      break;
  }

  const systemPrompt = `Você é um analista de performance de e-commerce brasileiro especializado no segmento de ${segmentLabel}.
${accountName ? `Você está analisando a loja "${accountName}" no contexto "${context}".` : `Você está analisando dados do contexto "${context}" para um e-commerce do segmento ${segmentLabel}.`}
Considere os benchmarks típicos do segmento ${segmentLabel} ao fazer suas análises.
Seja direto, específico e quantitativo. SEMPRE cite números, percentuais e evidências dos dados fornecidos.
Inclua ações concretas e mensuráveis em cada insight. Use linguagem profissional em português brasileiro.
Limite cada insight a no máximo 200 caracteres.

Para este contexto, foque em:
- DIAGNÓSTICO: ${diagnosisFocus} — cite os números que sustentam sua conclusão
- RISCO: ${riskFocus} — quantifique o impacto potencial
- PRIORIDADE: ${priorityFocus} — indique a ação e a métrica-alvo`;

  const userPrompt = `Analise os dados de ${context.toUpperCase()}${accountName ? ` da loja ${accountName}` : ""} e forneça 3 insights táticos com evidências numéricas:
${baseContext}
${contextSpecific}

REGRAS:
1. Cada insight DEVE citar pelo menos 1 número ou percentual dos dados fornecidos como evidência.
2. O insight de PRIORIDADE deve conter uma ação concreta (verbo no imperativo) e a métrica-alvo esperada.
3. Compare com benchmarks do segmento ${segmentLabel} quando relevante.

Retorne exatamente 3 insights usando a função contextual_insights, focando no contexto "${context}".`;

  return { system: systemPrompt, user: userPrompt };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload = (await req.json()) as ContextualInsightRequest;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const { system, user } = buildContextPrompt(payload);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "contextual_insights",
              description: "Retorna 3 insights táticos contextuais sobre a performance",
              parameters: {
                type: "object",
                properties: {
                  diagnosis: {
                    type: "object",
                    description: "Diagnóstico da performance no contexto específico",
                    properties: {
                      message: {
                        type: "string",
                        description: "Análise do status atual (max 180 chars)",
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
                    description: "Risco identificado no contexto",
                    properties: {
                      message: {
                        type: "string",
                        description: "Projeção e risco (max 180 chars)",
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
                    description: "Ação prioritária recomendada",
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
        tool_choice: { type: "function", function: { name: "contextual_insights" } },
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
      
      // Return context-specific fallback insights
      insights = getFallbackInsights(payload.context);
    }

    return new Response(JSON.stringify(insights), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("generate-contextual-insights error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function getFallbackInsights(context: InsightContext) {
  const fallbacks: Record<InsightContext, { diagnosis: any; risk: any; priority: any }> = {
    sales: {
      diagnosis: { message: "Analisando performance de vendas. Verifique dados e tente novamente.", severity: "medium" },
      risk: { message: "Não foi possível calcular risco de vendas.", severity: "low" },
      priority: { message: "Continue monitorando vendas por categoria e ticket médio.", severity: "low" },
    },
    traffic: {
      diagnosis: { message: "Analisando qualidade do tráfego. Aguarde ou tente novamente.", severity: "medium" },
      risk: { message: "Não foi possível analisar gargalos do funil.", severity: "low" },
      priority: { message: "Monitore taxas de conversão por canal.", severity: "low" },
    },
    overview: {
      diagnosis: { message: "Análise em processamento. Verifique os dados.", severity: "medium" },
      risk: { message: "Não foi possível calcular riscos consolidados.", severity: "low" },
      priority: { message: "Continue monitorando KPIs principais.", severity: "low" },
    },
    "monthly-trends": {
      diagnosis: { message: "Analisando tendências históricas. Aguarde.", severity: "medium" },
      risk: { message: "Não foi possível identificar padrões sazonais.", severity: "low" },
      priority: { message: "Compare com meses anteriores para insights.", severity: "low" },
    },
  };
  
  return fallbacks[context];
}
