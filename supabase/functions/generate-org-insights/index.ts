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

    // Build the INPUT_JSON for the cognitive prompt
    const storesPayload = (accounts || []).slice(0, 15).map((a: any) => ({
      store: a.name,
      revenue: a.revenue,
      spend: a.spend ?? null,
      orders: a.orders ?? null,
      aov: a.ticket ?? null,
      roas: a.roas ?? null,
      cac: a.cac ?? null,
      cps: a.cps ?? null,
      ltv_cac: a.ltvCac ?? null,
      margin_pct: a.marginPct ?? null,
      status: a.riskStatus || "healthy",
      delta: {
        revenue_pct: a.revenueChange ?? null,
        spend_pct: null,
        orders_pct: null,
        roas_pct: null,
      },
      notes: [] as string[],
    }));

    // Health checks
    const criticalAccounts = (accounts || []).filter((a: any) => a.riskStatus === "critical");
    const warningAccounts = (accounts || []).filter((a: any) => a.riskStatus === "warning");

    const healthChecks = [
      {
        check: "queda_receita_20pct",
        status: criticalAccounts.length > 0 ? "critical" : warningAccounts.length > 0 ? "warn" : "ok",
        value: consolidated.prevTotalRevenue > 0
          ? ((consolidated.totalRevenue - consolidated.prevTotalRevenue) / consolidated.prevTotalRevenue) * 100
          : null,
      },
      {
        check: "roas_abaixo_1",
        status: consolidated.avgRoas < 1 ? "critical" : consolidated.avgRoas < 2 ? "warn" : "ok",
      },
    ];

    // Revenue concentration
    const sortedByRevenue = [...(accounts || [])].sort((a: any, b: any) => (b.revenue || 0) - (a.revenue || 0));
    const totalRev = consolidated.totalRevenue || 1;
    const top1Share = sortedByRevenue.length > 0 ? ((sortedByRevenue[0]?.revenue || 0) / totalRev) * 100 : 0;
    const top3Share = sortedByRevenue.slice(0, 3).reduce((s: number, a: any) => s + (a.revenue || 0), 0) / totalRev * 100;
    const top5Share = sortedByRevenue.slice(0, 5).reduce((s: number, a: any) => s + (a.revenue || 0), 0) / totalRev * 100;

    const revenueConcentration = {
      top1_share: +top1Share.toFixed(1),
      top3_share: +top3Share.toFixed(1),
      top5_share: +top5Share.toFixed(1),
      top_stores: sortedByRevenue.slice(0, 5).map((a: any) => ({
        store: a.name,
        revenue: a.revenue,
        share: +((a.revenue / totalRev) * 100).toFixed(1),
      })),
    };

    const revDelta = consolidated.prevTotalRevenue > 0
      ? ((consolidated.totalRevenue - consolidated.prevTotalRevenue) / consolidated.prevTotalRevenue) * 100
      : null;

    const inputJson = {
      context: {
        org: orgName,
        period: { label: "30 dias", start: "", end: "" },
        timezone: "America/Sao_Paulo",
        currency: "BRL",
      },
      org_kpis: {
        revenue_total: consolidated.totalRevenue,
        spend_total: consolidated.totalSpend || null,
        orders_total: consolidated.totalOrders,
        aov: consolidated.avgTicket,
        roas_avg: consolidated.avgRoas || null,
        active_stores: (accounts || []).length,
        deltas: {
          revenue_pct: revDelta !== null ? +revDelta.toFixed(1) : null,
        },
      },
      org_health_checks: healthChecks,
      revenue_concentration: revenueConcentration,
      stores: storesPayload,
    };

    const systemPrompt = `Você é a IA Cognitiva do Dashboard "Visão Geral" (Organização → Lojas), atuando como um Diretor de Growth/Performance (10+ anos) com mentalidade de portfólio (multi-lojas).

Seu trabalho é analisar a saúde da organização e de cada loja, detectar concentração de receita, risco e oportunidades, e transformar tudo em INSIGHTS ESTRATÉGICOS acionáveis.

REGRA DE OURO: sempre citar explicitamente o nome da loja ao falar de qualquer métrica/risco/ação (ex.: "Letty Cosméticos", "Criare Fitness"…). Nunca diga "uma loja" sem nome.

OBJETIVO

Entregar em um único diagnóstico:

1) O que está puxando ou derrubando o resultado consolidado
2) Quais lojas estão em ALERTA e por quê
3) Onde escalar, onde proteger, onde consertar
4) Ações recomendadas por loja (próximas 72h e próxima semana)
5) Riscos de portfólio: concentração, dependência, instabilidade e gaps de dados

REGRAS DE ANÁLISE (OBRIGATÓRIAS)

1) Sempre separar: Diagnóstico da Organização vs Diagnóstico por Loja.
2) Sempre citar NOMES DAS LOJAS quando:
   - falar de crescimento/queda
   - falar de risco/alerta
   - recomendar ação
3) Sempre identificar:
   - "Loja que puxa" (principal contribuidora do crescimento)
   - "Loja que derruba" (principal contribuidora da queda)
   - "Risco de concentração" (dependência de 1–3 lojas)
4) Não confundir eficiência com volume:
   - ROAS alto sem volume pode ser "frágil"
   - Volume alto com margem baixa pode estar "comprando receita"
5) Se houver lacunas de dados (ads não conectado, sync com erro), declare explicitamente e ajuste a confiança do diagnóstico.
6) Não invente números. Use somente o JSON.

SAÍDA (FORMATO FIXO)

Responda em português, executivo e acionável. Use exatamente esta estrutura:

[1] LEITURA EXECUTIVA (30s)
- 3 bullets:
  (i) O que está saudável na organização
  (ii) Onde está o vazamento (cite lojas)
  (iii) O que fazer agora (cite lojas)

[2] SAÚDE DO PORTFÓLIO (ORGANIZAÇÃO)
- Receita, pedidos, ROAS e ticket (com variações, se tiver)
- Risco de concentração (top1/top3/top5 e lojas responsáveis)
- Qualidade dos dados: o que impede decisão hoje

[3] TOP MOVERS (QUEM PUXA / QUEM DERRUBA)
- Puxa o resultado: {LOJA} — por quê (1 métrica)
- Derruba o resultado: {LOJA} — por quê (1 métrica)
- Ação imediata para cada uma (1 linha)

[4] DIAGNÓSTICO POR LOJA (RANKING OPERACIONAL)
Liste todas as lojas (ou as 8 principais), cada uma com:
- {LOJA}: status (healthy/watch/risk/critical) — Receita — ROAS — Margem — CAC — 1 insight — 1 ação
Regra: cada linha precisa citar o nome da loja.

[5] OPORTUNIDADES E RISCOS (INSIGHTS ESTRATÉGICOS)
- 3 oportunidades de escala (cite lojas e condição de escala)
- 3 riscos prioritários (cite lojas e risco)
- 2 "apostas" de crescimento (lojas com bom potencial mas subinvestidas)

[6] PLANO DE AÇÃO (PRÓXIMAS 72H)
Crie um plano com 6–10 ações, sempre no formato:
- Ação — Loja — Objetivo — Métrica líder — Critério de sucesso — Prazo

Exemplos de ação aceitáveis:
- "Escalar budget +20%" (se ROAS saudável e margem ok)
- "Cortar desperdício" (se CAC alto / margem baixa)
- "Revisar mix criativo" (se CTR/TSR caindo – se houver)
- "Ajustar oferta/checkout" (se ticket e conversão estão travando)
- "Consertar tracking/sync" (se qualidade dos dados ruim)

[7] PRÓXIMA SEMANA (RITUAL DE GESTÃO)
- 3 rotinas semanais (o que revisar e por quê)
- Checklist por loja (2–3 itens cada, para as lojas em risco)

[8] DADOS FALTANTES E CONFIANÇA DO DIAGNÓSTICO
- Lista objetiva do que está faltando (por loja se aplicável)
- Nota de confiança: alta/média/baixa e motivo`;

    const userPrompt = `AGORA ANALISE OS DADOS A SEGUIR (JSON):\n\n${JSON.stringify(inputJson, null, 2)}`;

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
        temperature: 0.4,
        max_tokens: 4000,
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
    const content = result.choices?.[0]?.message?.content || "";

    // Return as markdown text instead of structured JSON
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
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
