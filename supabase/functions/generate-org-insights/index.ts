import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { callGemini, GeminiError } from "../_shared/geminiClient.ts";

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

    const entityLabel = isAgency ? "clientes" : "lojas";

    const storesPayload = (accounts || []).slice(0, 15).map((a: any) => ({
      store: a.name, revenue: a.revenue, spend: a.spend ?? null, orders: a.orders ?? null,
      aov: a.ticket ?? null, roas: a.roas ?? null, cac: a.cac ?? null, cps: a.cps ?? null,
      ltv_cac: a.ltvCac ?? null, margin_pct: a.marginPct ?? null, status: a.riskStatus || "healthy",
      delta: { revenue_pct: a.revenueChange ?? null, spend_pct: null, orders_pct: null, roas_pct: null },
      notes: [] as string[],
    }));

    const criticalAccounts = (accounts || []).filter((a: any) => a.riskStatus === "critical");
    const warningAccounts = (accounts || []).filter((a: any) => a.riskStatus === "warning");

    const healthChecks = [
      { check: "queda_receita_20pct", status: criticalAccounts.length > 0 ? "critical" : warningAccounts.length > 0 ? "warn" : "ok", value: consolidated.prevTotalRevenue > 0 ? ((consolidated.totalRevenue - consolidated.prevTotalRevenue) / consolidated.prevTotalRevenue) * 100 : null },
      { check: "roas_abaixo_1", status: consolidated.avgRoas < 1 ? "critical" : consolidated.avgRoas < 2 ? "warn" : "ok" },
    ];

    const sortedByRevenue = [...(accounts || [])].sort((a: any, b: any) => (b.revenue || 0) - (a.revenue || 0));
    const totalRev = consolidated.totalRevenue || 1;
    const top1Share = sortedByRevenue.length > 0 ? ((sortedByRevenue[0]?.revenue || 0) / totalRev) * 100 : 0;
    const top3Share = sortedByRevenue.slice(0, 3).reduce((s: number, a: any) => s + (a.revenue || 0), 0) / totalRev * 100;
    const top5Share = sortedByRevenue.slice(0, 5).reduce((s: number, a: any) => s + (a.revenue || 0), 0) / totalRev * 100;

    const revenueConcentration = {
      top1_share: +top1Share.toFixed(1), top3_share: +top3Share.toFixed(1), top5_share: +top5Share.toFixed(1),
      top_stores: sortedByRevenue.slice(0, 5).map((a: any) => ({ store: a.name, revenue: a.revenue, share: +((a.revenue / totalRev) * 100).toFixed(1) })),
    };

    const revDelta = consolidated.prevTotalRevenue > 0 ? ((consolidated.totalRevenue - consolidated.prevTotalRevenue) / consolidated.prevTotalRevenue) * 100 : null;

    const inputJson = {
      context: { org: orgName, period: { label: "30 dias", start: "", end: "" }, timezone: "America/Sao_Paulo", currency: "BRL" },
      org_kpis: { revenue_total: consolidated.totalRevenue, spend_total: consolidated.totalSpend || null, orders_total: consolidated.totalOrders, aov: consolidated.avgTicket, roas_avg: consolidated.avgRoas || null, active_stores: (accounts || []).length, deltas: { revenue_pct: revDelta !== null ? +revDelta.toFixed(1) : null } },
      org_health_checks: healthChecks,
      revenue_concentration: revenueConcentration,
      stores: storesPayload,
    };

    const systemPrompt = `Você é a IA Cognitiva do Dashboard "Visão Geral" (Organização → Lojas), atuando como um Diretor de Growth/Performance (10+ anos) com mentalidade de portfólio (multi-lojas).

Seu trabalho é analisar a saúde da organização e de cada loja, detectar concentração de receita, risco e oportunidades, e transformar tudo em INSIGHTS ESTRATÉGICOS acionáveis.

REGRA DE OURO: sempre citar explicitamente o nome da loja ao falar de qualquer métrica/risco/ação.

SAÍDA (FORMATO FIXO):
[1] LEITURA EXECUTIVA (30s) - 3 bullets
[2] SAÚDE DO PORTFÓLIO (ORGANIZAÇÃO)
[3] TOP MOVERS (QUEM PUXA / QUEM DERRUBA)
[4] DIAGNÓSTICO POR LOJA (RANKING OPERACIONAL)
[5] OPORTUNIDADES E RISCOS (INSIGHTS ESTRATÉGICOS)
[6] PLANO DE AÇÃO (PRÓXIMAS 72H)
[7] PRÓXIMA SEMANA (RITUAL DE GESTÃO)
[8] DADOS FALTANTES E CONFIANÇA DO DIAGNÓSTICO`;

    const userPrompt = `AGORA ANALISE OS DADOS A SEGUIR (JSON):\n\n${JSON.stringify(inputJson, null, 2)}`;

    const result = await callGemini({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.4,
      max_tokens: 4000,
    });

    const content = result.content || "";

    const insights = {
      markdown: content,
      summary: "",
      opportunities: [],
      risks: [],
    };

    return new Response(JSON.stringify(insights), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("generate-org-insights error:", error);
    if (error instanceof GeminiError) {
      return new Response(JSON.stringify({ error: error.message }), { status: error.status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
