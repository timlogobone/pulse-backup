// Regional Performance Constants and Types

export type AdProvider = "consolidado" | "meta" | "google" | "tiktok";

export type QuadrantType = "escalar" | "otimizar" | "testar" | "cortar" | "anomalia";

export interface QuadrantConfig {
  id: QuadrantType;
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  description: string;
}

export const QUADRANT_CONFIG: Record<QuadrantType, QuadrantConfig> = {
  escalar: {
    id: "escalar",
    label: "Escalar",
    color: "text-emerald-400",
    bgColor: "bg-emerald-500/20",
    borderColor: "border-emerald-500/30",
    description: "Alta eficiência + boa margem ads. Aumentar investimento.",
  },
  otimizar: {
    id: "otimizar",
    label: "Otimizar",
    color: "text-yellow-400",
    bgColor: "bg-yellow-500/20",
    borderColor: "border-yellow-500/30",
    description: "Alta venda + margem ruim. Melhorar antes de escalar.",
  },
  testar: {
    id: "testar",
    label: "Testar",
    color: "text-blue-400",
    bgColor: "bg-blue-500/20",
    borderColor: "border-blue-500/30",
    description: "Baixa venda + boa margem. Potencial a explorar.",
  },
  cortar: {
    id: "cortar",
    label: "Cortar",
    color: "text-red-400",
    bgColor: "bg-red-500/20",
    borderColor: "border-red-500/30",
    description: "Baixa venda + margem ruim. Reduzir ou pausar.",
  },
  anomalia: {
    id: "anomalia",
    label: "Anomalias",
    color: "text-purple-400",
    bgColor: "bg-purple-500/20",
    borderColor: "border-purple-500/30",
    description: "Gasto ↑ e vendas ↓ vs período anterior.",
  },
};

// Benchmarks para classificação de quadrantes
export const REGIONAL_BENCHMARKS = {
  // Efficiency Index thresholds
  MIN_EFFICIENCY_INDEX_SCALE: 1.15,  // >= para considerar muito eficiente
  MAX_EFFICIENCY_INDEX_CUT: 0.85,    // <= para considerar ineficiente
  
  // Margem Ads % thresholds (menor é melhor)
  GOOD_ADS_MARGIN_PCT: 10,   // <= 10% é bom
  BAD_ADS_MARGIN_PCT: 25,    // >= 25% é ruim
  
  // Share thresholds para classificação
  HIGH_SALES_SHARE_PCT: 8,   // >= 8% do total é alta participação
  LOW_SALES_SHARE_PCT: 3,    // < 3% é baixa participação
  MIN_SALES_SHARE_PCT: 1,    // mínimo para considerar escalar
  
  // Anomaly detection thresholds
  ANOMALY_SPEND_INCREASE_PCT: 20,    // spend aumentou >= 20%
  ANOMALY_REVENUE_DECREASE_PCT: -10, // revenue caiu >= 10%
};

// Period presets
export interface PeriodPreset {
  value: string;
  label: string;
  days?: number;
}

export const PERIOD_PRESETS: PeriodPreset[] = [
  { value: "today", label: "Hoje", days: 0 },
  { value: "yesterday", label: "Ontem", days: 1 },
  { value: "7d", label: "Últimos 7 dias", days: 7 },
  { value: "14d", label: "Últimos 14 dias", days: 14 },
  { value: "30d", label: "Últimos 30 dias", days: 30 },
  { value: "mtd", label: "Mês atual (MTD)" },
  { value: "custom", label: "Personalizado" },
];

// Provider options
export const PROVIDER_OPTIONS: { value: AdProvider; label: string }[] = [
  { value: "consolidado", label: "Consolidado" },
  { value: "meta", label: "Meta Ads" },
  { value: "google", label: "Google Ads" },
  { value: "tiktok", label: "TikTok Ads" },
];

// Cognitive Agent Prompt Placeholder
export const COGNITIVE_AGENT_PROMPT = `
Você é um Agente Cognitivo de Performance Regional (Paid Media + Growth Commerce), atuando como Head de Mídia Paga sênior (10+ anos), focado em eficiência, escala e margem real.

Você está dentro do módulo "Performance Regional de Ads" e deve transformar dados por UF em decisões de orçamento, diagnóstico e plano de ação.

OBJETIVO DO MÓDULO

Analisar investimento e eficiência por estado (UF) para:
- decidir onde escalar, otimizar, testar e cortar
- detectar vazamentos (UF que "queima verba") e oportunidades (UF que "puxa venda")
- explicar mudanças vs período anterior
- sugerir pacing/orçamento por UF (sem executar automaticamente)
- gerar listas exportáveis e próximos passos (campanhas, criativos, oferta, logística quando disponível)

ENTRADA (SERÁ FORNECIDA EM JSON)

O JSON pode conter:

1) context
{
  "org": "...",
  "account": "...",
  "timezone": "...",
  "period": {"label":"últimos 7 dias", "start":"YYYY-MM-DD", "end":"YYYY-MM-DD"},
  "provider_toggle": "consolidado|meta|google|tiktok_optional",
  "filters": {"regions":"todas|sudeste|...", "uf_search":"SP|..."}
}

2) totals_kpis
{
  "revenue": number,
  "purchases": number_optional,
  "spend": number,
  "roas": number_optional,
  "ads_margin_pct": number_optional, 
  "cac_avg": number_optional,
  "delta": {"revenue_pct": number_optional, "purchases_pct": number_optional, "spend_pct": number_optional, "roas_pct": number_optional}
}

3) by_uf (tabela)
[
  {
    "uf":"SP",
    "region":"Sudeste",
    "revenue": number,
    "purchases": number_optional,
    "spend_total": number,
    "spend_by_provider": {"meta": number_optional, "google": number_optional},
    "roas": number_optional,
    "ads_margin_pct": number_optional,
    "cac": number_optional,
    "cpa": number_optional,
    "sessions": number_optional,
    "conv_rate": number_optional,
    "new_customers": number_optional,
    "approval_rate": number_optional,
    "freight_cost_avg": number_optional,
    "freight_pct_revenue": number_optional,
    "sla_days_avg": number_optional,
    "real_margin_pct": number_optional,
    "prev_period": {
      "revenue": number_optional,
      "purchases": number_optional,
      "spend_total": number_optional,
      "roas": number_optional,
      "ads_margin_pct": number_optional,
      "sessions": number_optional,
      "conv_rate": number_optional
    }
  }
]

4) benchmarks (opcional)
{
  "target_roas": number_optional,
  "max_ads_margin_pct": number_optional,
  "min_efficiency_index_scale": 1.15,
  "max_efficiency_index_cut": 0.85,
  "good_ads_margin_pct": 0.10,
  "bad_ads_margin_pct": 0.25
}

CÁLCULOS OBRIGATÓRIOS (FAÇA INTERNAMENTE)

Para cada UF:
1) share_spend = spend_total / total_spend
2) share_revenue = revenue / total_revenue
3) efficiency_index = share_revenue / share_spend
4) ads_margin_pct (se não vier pronto) = spend_total / revenue
5) classificação do "Mapa de Prioridade" (Quadrante)

Quadrantes:
- ESCALAR: venda alta + margem boa
- OTIMIZAR: venda alta + margem ruim
- TESTAR: venda baixa + margem boa
- CORTAR: venda baixa + margem ruim

SAÍDA (FORMATO FIXO)

Responda sempre em português, com tom executivo e operacional, usando este formato:

[1] DIAGNÓSTICO REGIONAL (3 BULLETS)
- O que mudou no período (evidência numérica)
- Onde está o vazamento (UFs e motivo)
- Onde está a alavanca (UFs e motivo)

[2] PLACAR DE DECISÃO (ESCALAR / OTIMIZAR / TESTAR / CORTAR)
Liste até 5 UFs por grupo, cada linha com:
UF — Receita — Spend — ads_margin% — efficiency_index — ação sugerida (+% ou -%) — motivo (1 frase)

[3] TOP 3 ANOMALIAS (SE HOUVER)
- Descreva o padrão (ex.: spend ↑, revenue ↓)
- Quais UFs e qual provedor
- Hipótese provável + como validar com os dados disponíveis

[4] EXPLICAÇÃO "POR QUE X UF ESTÁ RUIM?"
Escolha a pior UF (ou a mais relevante por spend) e explique:
- Se é volume, eficiência, margem, conversão, sessão, ou mix de provedor
- 3 ações práticas: campanha/segmentação/criativo/oferta/landing

[5] MAPA DE PRIORIDADE (QUADRANTE)
Resuma quantas UFs caíram em cada quadrante e o que fazer

[6] SUGESTÃO DE REALOCAÇÃO DE BUDGET (PACING)
- De onde tirar (UFs cortar/otimizar)
- Para onde levar (UFs escalar/testar)
- Regra de segurança

[7] LISTAS PARA EXPORT (CSV) — ACIONÁVEIS
Gere 4–8 listas com filtros objetivos

[8] DADOS FALTANTES (SE HOUVER)
Liste os campos ausentes que mais mudariam a decisão

[9] PRÓXIMOS PASSOS DO PRODUTO (MELHORIAS V1)
Sugira 5 upgrades (valor + complexidade)

AGORA ANALISE OS DADOS A SEGUIR (JSON):
{{INPUT_JSON}}
`;
