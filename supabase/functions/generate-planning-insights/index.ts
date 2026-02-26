import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { callGemini, GeminiError } from "../_shared/geminiClient.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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

interface MonthlyData { month: number; revenue_captured: number; revenue_billed: number; spend_total: number; sessions_total: number; orders_captured: number; ticket: number; conv_rate: number; retention_rate: number; approval_rate: number; cps_media: number; roas: number; }
interface InsightRequest { year: number; segment: string; planned: { totalRevenue: number; totalSpend: number; totalOrders: number; totalSessions: number; avgRetentionRate: number; avgConvRate: number; avgApprovalRate: number; avgTicket: number; avgCpsMedia: number; plannedRoas: number }; plannedMonthly: MonthlyData[]; historical: { year: number; totalRevenue: number; totalSpend: number; totalOrders: number; totalSessions: number; avgRetentionRate: number; avgConvRate: number; avgTicket: number; roas: number } | null; historicalMonthly: MonthlyData[] | null; executed: { totalRevenue: number; totalSpend: number; totalOrders: number; totalSessions: number; avgConvRate: number; avgApprovalRate: number; avgRoas: number; monthsWithData: number }; }

const MONTH_NAMES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as InsightRequest;
    const { year, segment, planned, plannedMonthly, historical, historicalMonthly, executed } = body;

    const bench = SEGMENT_BENCHMARKS[segment] || SEGMENT_BENCHMARKS.general;
    const formatCurrency = (value: number) => `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
    const pct = (a: number, b: number) => b > 0 ? (((a - b) / b) * 100).toFixed(1) : "N/A";

    let yoySection = "", waterfallSection = "";
    if (historical) {
      yoySection = `
COMPARATIVO ANO A ANO (${year} vs ${year - 1}):
- Receita: ${formatCurrency(planned.totalRevenue)} vs ${formatCurrency(historical.totalRevenue)} (${pct(planned.totalRevenue, historical.totalRevenue)}%)
- Invest: ${formatCurrency(planned.totalSpend)} vs ${formatCurrency(historical.totalSpend)} (${pct(planned.totalSpend, historical.totalSpend)}%)
- ROAS: ${planned.plannedRoas.toFixed(1)}x vs ${historical.roas.toFixed(1)}x`;
      const S0 = historical.totalSessions, C0 = historical.avgConvRate / 100, T0 = historical.avgTicket;
      const S1 = planned.totalSessions, C1 = planned.avgConvRate / 100, T1 = planned.avgTicket;
      const deltaTotal = planned.totalRevenue - historical.totalRevenue;
      const impS = (S1 - S0) * C0 * T0, impC = S0 * (C1 - C0) * T0, impT = S0 * C0 * (T1 - T0);
      const pctOf = (v: number) => deltaTotal !== 0 ? ((v / deltaTotal) * 100).toFixed(1) : "0";
      waterfallSection = `
WATERFALL:
- Delta: ${formatCurrency(deltaTotal)}
- Sessões: ${formatCurrency(impS)} (${pctOf(impS)}%)
- Conversão: ${formatCurrency(impC)} (${pctOf(impC)}%)
- Ticket: ${formatCurrency(impT)} (${pctOf(impT)}%)`;
    }

    let monthlySection = "";
    if (plannedMonthly?.length) {
      const totalRev = plannedMonthly.reduce((s, m) => s + m.revenue_captured, 0);
      monthlySection = `
MENSAL:
${plannedMonthly.map(m => `  ${MONTH_NAMES[m.month - 1]}: ${formatCurrency(m.revenue_captured)} (${totalRev > 0 ? ((m.revenue_captured / totalRev) * 100).toFixed(1) : "0"}%) | ROAS ${m.roas}x | Conv ${m.conv_rate}%`).join("\n")}`;
    }

    const benchSection = `
BENCHMARKS "${segment.toUpperCase()}":
- Conv: ${bench.conv_rate.low}-${bench.conv_rate.high}%
- Ticket: ${formatCurrency(bench.ticket.low)}-${formatCurrency(bench.ticket.high)}
- ROAS: ${bench.roas.low}-${bench.roas.high}x`;

    let executedSection = "";
    if (executed.monthsWithData > 0) {
      executedSection = `
EXECUÇÃO (${executed.monthsWithData} meses): Receita ${formatCurrency(executed.totalRevenue)} | ROAS ${executed.avgRoas.toFixed(1)}x | Conv ${executed.avgConvRate.toFixed(2)}%`;
    }

    const systemPrompt = `Você é um Head de Growth e Planejamento Estratégico de e-commerce brasileiro. Analise a QUALIDADE e VIABILIDADE do planejamento anual. Seja direto e quantitativo. Max 200 chars por insight.`;

    const userPrompt = `Analise o planejamento ${year} (segmento "${segment}"):

TOTAIS: Receita ${formatCurrency(planned.totalRevenue)} | Invest ${formatCurrency(planned.totalSpend)} | ROAS ${planned.plannedRoas.toFixed(1)}x | Conv ${planned.avgConvRate.toFixed(2)}% | Ticket ${formatCurrency(planned.avgTicket)}${yoySection}${waterfallSection}${monthlySection}${benchSection}${executedSection}

Retorne 3 insights via planning_insights.`;

    const result = await callGemini({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      tools: [{
        type: "function",
        function: {
          name: "planning_insights",
          description: "3 insights sobre qualidade do planejamento",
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
      }],
      tool_choice: { type: "function", function: { name: "planning_insights" } },
    });

    if (!result.toolCall) {
      throw new Error("Invalid AI response format");
    }

    const insights = JSON.parse(result.toolCall.arguments);

    return new Response(JSON.stringify(insights), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    console.error("generate-planning-insights error:", error);
    if (error instanceof GeminiError) {
      return new Response(JSON.stringify({ error: error.message }), { status: error.status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
