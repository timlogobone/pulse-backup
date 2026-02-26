import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { callGemini, GeminiError } from "../_shared/geminiClient.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type InsightContext = "sales" | "traffic" | "overview" | "monthly-trends";

const SEGMENT_LABELS: Record<string, string> = {
  fashion: "Moda e Acessórios", beauty: "Beleza e Cosméticos", electronics: "Eletrônicos",
  home: "Casa e Decoração", food: "Alimentos e Bebidas", health: "Saúde e Suplementos",
  sports: "Esportes e Fitness", kids: "Infantil e Bebê", pet: "Pet Shop",
  books: "Livros e Papelaria", auto: "Automotivo", other: "E-commerce Geral",
};

interface ContextualInsightRequest {
  context: InsightContext;
  accountName?: string;
  year: number;
  month: number;
  currentDay: number;
  daysInMonth: number;
  segment?: string;
  mtd: { revenue: number; spend: number; sessions: number; orders: number; roas: number | null; cps: number | null; convRate: number | null; ticket: number | null };
  planned: { revenue: number; spend: number; orders: number; sessions: number; roas: number } | null;
  contextData?: {
    topProducts?: Array<{ name: string; revenue: number; qty: number }>;
    topCategories?: Array<{ name: string; revenue: number; pct: number }>;
    avgProductPrice?: number;
    pendingOrders?: number;
    paymentApproval?: Array<{ method: string; approvalRate: number; orders: number }>;
    categoryConcentration?: Array<{ name: string; pct: number }>;
    bestWeekday?: { day: string; revenue: number } | null;
    worstWeekday?: { day: string; revenue: number } | null;
    funnelRates?: { viewToCart: number; cartToCheckout: number; checkoutToPurchase: number; overallConversion: number };
    channelDistribution?: Array<{ channel: string; sessions: number; pct: number }>;
    bounceRate?: number;
    cpsGeral?: number;
    cpsMeta?: number;
    cpsGoogle?: number;
    organicVsPaidRatio?: number;
    currentMonthVsAvg?: number;
    trend3m?: number;
    bestMonth?: { month: string; revenue: number };
    worstMonth?: { month: string; revenue: number };
    seasonality?: string;
  };
}

const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

const formatCurrency = (value: number) =>
  `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function buildContextPrompt(payload: ContextualInsightRequest): { system: string; user: string } {
  const { context, accountName, year, month, currentDay, daysInMonth, mtd, planned, contextData, segment } = payload;
  const segmentLabel = SEGMENT_LABELS[segment || "fashion"] || SEGMENT_LABELS.fashion;
  const daysRemaining = daysInMonth - currentDay;
  const pctMonthComplete = (currentDay / daysInMonth) * 100;
  let revenueGap = 0, projectedRevenue = 0, dailyRevenueNeeded = 0;
  if (planned && planned.revenue > 0) {
    const proRataTarget = (planned.revenue * currentDay) / daysInMonth;
    revenueGap = mtd.revenue > 0 ? ((mtd.revenue - proRataTarget) / proRataTarget) * 100 : -100;
    const avgDailyRevenue = currentDay > 0 ? mtd.revenue / currentDay : 0;
    projectedRevenue = avgDailyRevenue * daysInMonth;
    const revenueRemaining = planned.revenue - mtd.revenue;
    dailyRevenueNeeded = daysRemaining > 0 ? revenueRemaining / daysRemaining : 0;
  }
  const storeHeader = accountName ? `LOJA: ${accountName}\n` : "";
  const baseContext = `${storeHeader}CONTEXTO: ${monthNames[month - 1]} ${year}, Dia ${currentDay} de ${daysInMonth} (${pctMonthComplete.toFixed(0)}% do mês)\n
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
  let diagnosisFocus = "", riskFocus = "", priorityFocus = "";

  switch (context) {
    case "sales":
      diagnosisFocus = "performance de vendas"; riskFocus = "gap vs meta de vendas"; priorityFocus = "otimização de categorias e produtos";
      if (contextData?.topCategories?.length) { contextSpecific += `\n\nTOP CATEGORIAS:\n${contextData.topCategories.slice(0, 3).map(c => `${c.name}: ${formatCurrency(c.revenue)} (${c.pct.toFixed(1)}%)`).join("\n")}`; }
      if (contextData?.topProducts?.length) { contextSpecific += `\n\nTOP PRODUTOS:\n${contextData.topProducts.slice(0, 5).map(p => `${p.name}: ${p.qty} un, ${formatCurrency(p.revenue)}`).join("\n")}`; }
      if (contextData?.paymentApproval?.length) { contextSpecific += `\n\nAPROVAÇÃO POR PAGAMENTO:\n${contextData.paymentApproval.map(p => `${p.method}: ${p.approvalRate.toFixed(1)}% (${p.orders} pedidos)`).join("\n")}`; }
      if (contextData?.bestWeekday) { contextSpecific += `\n\nMELHOR DIA: ${contextData.bestWeekday.day} (${formatCurrency(contextData.bestWeekday.revenue)})`; }
      break;
    case "traffic":
      diagnosisFocus = "qualidade do tráfego"; riskFocus = "gargalos no funil de conversão"; priorityFocus = "melhoria da taxa de conversão";
      if (contextData?.funnelRates) { const f = contextData.funnelRates; contextSpecific += `\n\nFUNIL:\n- View → Cart: ${f.viewToCart.toFixed(1)}%\n- Cart → Checkout: ${f.cartToCheckout.toFixed(1)}%\n- Checkout → Compra: ${f.checkoutToPurchase.toFixed(1)}%\n- Geral: ${f.overallConversion.toFixed(2)}%`; }
      if (contextData?.channelDistribution?.length) { contextSpecific += `\n\nCANAIS:\n${contextData.channelDistribution.slice(0, 5).map(c => `${c.channel}: ${c.sessions.toLocaleString("pt-BR")} (${c.pct.toFixed(1)}%)`).join("\n")}`; }
      if (contextData?.cpsGeral) { contextSpecific += `\n\nCPS Geral: R$ ${contextData.cpsGeral.toFixed(2)}`; }
      break;
    case "overview":
      diagnosisFocus = "visão consolidada"; riskFocus = "risco consolidado"; priorityFocus = "ação prioritária global";
      contextSpecific += `\n\nEFICIÊNCIA:\n- CPS: ${mtd.cps ? formatCurrency(mtd.cps) : "N/A"}\n- Sessões: ${mtd.sessions.toLocaleString("pt-BR")}\n- Investimento: ${formatCurrency(mtd.spend)}`;
      break;
    case "monthly-trends":
      diagnosisFocus = "padrões do período de 12 meses"; riskFocus = "tendências negativas"; priorityFocus = "oportunidades com alavancas claras";
      if (contextData?.currentMonthVsAvg !== undefined) { contextSpecific += `\n\nMês atual vs Média 12M: ${contextData.currentMonthVsAvg >= 0 ? "+" : ""}${contextData.currentMonthVsAvg.toFixed(1)}%`; }
      if (contextData?.trend3m !== undefined) { contextSpecific += `\nTendência 3M: ${contextData.trend3m >= 0 ? "+" : ""}${contextData.trend3m.toFixed(1)}%/mês`; }
      if (contextData?.bestMonth) { contextSpecific += `\nMelhor: ${contextData.bestMonth.month} (${formatCurrency(contextData.bestMonth.revenue)})`; }
      if (contextData?.seasonality) { contextSpecific += `\nSazonalidade: ${contextData.seasonality}`; }
      break;
  }

  const systemPrompt = `Você é um analista de performance de e-commerce brasileiro especializado no segmento de ${segmentLabel}.
${accountName ? `Você está analisando a loja "${accountName}" no contexto "${context}".` : ""}
Seja direto, específico e quantitativo. Limite cada insight a no máximo 200 caracteres.
Para este contexto, foque em:
- DIAGNÓSTICO: ${diagnosisFocus}
- RISCO: ${riskFocus}
- PRIORIDADE: ${priorityFocus}`;

  const userPrompt = `Analise os dados de ${context.toUpperCase()}${accountName ? ` da loja ${accountName}` : ""} e forneça 3 insights táticos:
${baseContext}
${contextSpecific}

Retorne exatamente 3 insights usando a função contextual_insights.`;

  return { system: systemPrompt, user: userPrompt };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload = (await req.json()) as ContextualInsightRequest;
    const { system, user } = buildContextPrompt(payload);

    const result = await callGemini({
      model: "google/gemini-2.5-flash",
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
                diagnosis: { type: "object", properties: { message: { type: "string" }, severity: { type: "string", enum: ["low", "medium", "high"] } }, required: ["message", "severity"] },
                risk: { type: "object", properties: { message: { type: "string" }, severity: { type: "string", enum: ["low", "medium", "high"] } }, required: ["message", "severity"] },
                priority: { type: "object", properties: { message: { type: "string" }, severity: { type: "string", enum: ["low", "medium", "high"] } }, required: ["message", "severity"] },
              },
              required: ["diagnosis", "risk", "priority"],
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "contextual_insights" } },
    });

    let insights;
    if (result.toolCall) {
      try { insights = JSON.parse(result.toolCall.arguments); } catch { /* fallback */ }
    }
    if (!insights && result.content) {
      try { const m = result.content.match(/\{[\s\S]*\}/); if (m) insights = JSON.parse(m[0]); } catch { /* fallback */ }
    }
    if (!insights || !insights.diagnosis || !insights.risk || !insights.priority) {
      insights = getFallbackInsights(payload.context);
    }

    return new Response(JSON.stringify(insights), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    console.error("generate-contextual-insights error:", error);
    if (error instanceof GeminiError) {
      return new Response(JSON.stringify({ error: error.message }), { status: error.status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});

function getFallbackInsights(context: InsightContext) {
  const fallbacks: Record<InsightContext, any> = {
    sales: { diagnosis: { message: "Analisando performance de vendas.", severity: "medium" }, risk: { message: "Não foi possível calcular risco.", severity: "low" }, priority: { message: "Continue monitorando vendas.", severity: "low" } },
    traffic: { diagnosis: { message: "Analisando qualidade do tráfego.", severity: "medium" }, risk: { message: "Não foi possível analisar gargalos.", severity: "low" }, priority: { message: "Monitore taxas de conversão.", severity: "low" } },
    overview: { diagnosis: { message: "Análise em processamento.", severity: "medium" }, risk: { message: "Não foi possível calcular riscos.", severity: "low" }, priority: { message: "Continue monitorando KPIs.", severity: "low" } },
    "monthly-trends": { diagnosis: { message: "Analisando tendências.", severity: "medium" }, risk: { message: "Não foi possível identificar padrões.", severity: "low" }, priority: { message: "Compare com meses anteriores.", severity: "low" } },
  };
  return fallbacks[context];
}
