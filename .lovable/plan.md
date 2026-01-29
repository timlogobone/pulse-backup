
# Plano: Creative Radar - Monitoramento de Performance de Criativos Meta Ads

## Visao Geral

Este recurso cria uma nova seção "Creative Radar" dentro do menu Acompanhamento (ou um novo grupo "Criativos") para monitorar a performance de criativos Meta Ads em tempo real com métricas detalhadas, filtros por campanha/conjunto, personalização de métricas via drag-and-drop, e análise de IA especializada em mídia paga.

---

## Arquitetura da Solução

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                           FLUXO DE DADOS                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  Meta Ads API  →  sync-meta-ads-creatives  →  meta_ad_insights (new table) │
│                    (Edge Function)                                          │
│                           ↓                                                 │
│               useCreativeRadar (hook)  →  CreativeRadarPage                │
│                           ↓                                                 │
│               generate-creative-insights  →  AI Analysis                    │
│                    (Edge Function)                                          │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 1. Nova Tabela: `meta_ad_insights`

Armazena dados granulares de performance por criativo/anúncio.

**Campos:**

| Campo | Tipo | Descricao |
|-------|------|-----------|
| id | uuid | PK |
| account_id | uuid | FK para ecommerce_accounts |
| ad_id | text | ID do anúncio Meta |
| ad_name | text | Nome do anúncio |
| adset_id | text | ID do conjunto de anúncios |
| adset_name | text | Nome do conjunto |
| campaign_id | text | ID da campanha |
| campaign_name | text | Nome da campanha |
| date | date | Data do registro |
| format | text | Tipo (video, image, carousel) |
| template_tag | text | Tag opcional (ugc, produto_hero, etc) |
| thumbnail_url | text | URL da thumbnail |
| spend | numeric | Investimento |
| impressions | bigint | Impressoes |
| clicks | bigint | Cliques totais |
| link_clicks | bigint | Cliques no link |
| purchases | integer | Compras |
| revenue | numeric | Receita |
| reach | bigint | Alcance |
| video_plays | bigint | Plays de video |
| video_plays_3s | bigint | Plays 3 segundos |
| thruplays | bigint | ThruPlays |
| created_at | timestamp | Data criacao |

**Indices:** account_id + date, ad_id + date

---

## 2. Edge Function: `sync-meta-ads-creatives`

Nova Edge Function para sincronizar dados de criativos da API Meta Ads.

**Endpoints Meta Ads necessarios:**
- `/act_{ad_account_id}/ads` - Lista anuncios ativos
- `/act_{ad_account_id}/insights` com `level=ad` - Métricas por anúncio

**Campos solicitados:**
```
ad_id, ad_name, adset_id, adset_name, campaign_id, campaign_name,
spend, impressions, clicks, reach,
actions (purchase, link_click),
video_play_actions (video_view, video_p25_watched_actions, video_p50_watched_actions)
```

**Frequencia:** Manual ou via botao na página

---

## 3. Hook: `useCreativeRadar`

**Responsabilidades:**
- Buscar dados de `meta_ad_insights` para o período selecionado
- Calcular métricas derivadas:
  - CTR (Todos) = clicks / impressions * 100
  - CTR (Link) = link_clicks / impressions * 100
  - TSR (Thumb Stop) = (video_plays_3s / impressions) * 100
  - ROAS = revenue / spend
  - Connect Rate = landing_page_view / link_clicks  * 100
  - Conv Rate = purchases / link_clicks * 100
  - Video Play Rate = video_plays / impressions * 100
  - 3s Rate = video_plays_3s / impressions * 100
  - ThruPlay Rate = thruplays / impressions * 100
- Agregar por período para totais

**Retorno:**
```typescript
interface CreativeRadarData {
  summary: {
    ctrLink: number;
    tsrAvg: number;
    roasAvg: number;
    revenue: number;
    purchases: number;
    // Deltas vs período anterior
  };
  creatives: Creative[];
  campaigns: { id: string; name: string }[];
  adsets: { id: string; name: string; campaignId: string }[];
}
```

---

## 4. Página: `CreativeRadarPage.tsx`

**Layout:**

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ Creative Radar                                                           │
│ Monitore a performance dos seus criativos em tempo real                 │
│                                                                          │
│ [Período: Últimos 30 dias v] [Campanha: Todas v] [Conjunto: Todos v]    │
│ [Métrica Principal: CTR Link v] [Métricas Visíveis: ✓ dropdown]         │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐             │
│ │CTR Link │ │TSR Médio│ │ROAS Méd.│ │ Vendas  │ │ Compras │             │
│ │  3.2%   │ │  68.0%  │ │  4.2x   │ │R$45.2K  │ │   1K    │             │
│ │ +12.0%  │ │ +5.0%   │ │ +15.0%  │ │ +8.0%   │ │ +14.0%  │             │
│ └─────────┘ └─────────┘ └─────────┘ └─────────┘ └─────────┘             │
│                                                                          │
├──────────────────────────────────────────────────────────────────────────┤
│ Criativos                                                                │
│ ┌────────────────────┐ ┌────────────────────┐ ┌────────────────────┐    │
│ │ AD15 - UGC TESTIM  │ │ AD08 - PROD HERO   │ │ AD03 - APRESENT    │    │
│ │ ┌──────────────┐   │ │ ┌──────────────┐   │ │ ┌──────────────┐   │    │
│ │ │  [Thumbnail] │   │ │ │  [Thumbnail] │   │ │ │  [Thumbnail] │   │    │
│ │ │     ▶        │   │ │ │     ▶        │   │ │ │     ▶        │   │    │
│ │ └──────────────┘   │ │ └──────────────┘   │ │ └──────────────┘   │    │
│ │                    │ │                    │ │                    │    │
│ │ CTR (Todos)  4.8%  │ │ CTR (Todos)  4.2%  │ │ CTR (Todos)  3.8%  │    │
│ │ Compras       289  │ │ Compras       203  │ │ Compras       156  │    │
│ │ TSR (Stop)  85.0%  │ │ TSR (Stop)  78.0%  │ │ TSR (Stop)  72.0%  │    │
│ │ CTR Link     3.2%  │ │ CTR Link     2.8%  │ │ CTR Link     2.1%  │    │
│ │ Investimento R$4.2K│ │ Investimento R$3.1K│ │ Investimento R$2.4K│    │
│ │ ROAS         6.1x  │ │ ROAS         5.2x  │ │ ROAS         4.5x  │    │
│ └────────────────────┘ └────────────────────┘ └────────────────────┘    │
│                                                                          │
├──────────────────────────────────────────────────────────────────────────┤
│ Insights da IA                                                           │
│ Análises e recomendações baseadas na performance dos criativos           │
│                                                                          │
│ ┌─────────────────────────────────────────────────────────────────────┐  │
│ │ ★ Destaque                                      85% +32% vs média   │  │
│ │ Creative com TSR excepcional                                        │  │
│ │ AD15 (UGC TESTIMON) apresenta TSR de 85%...                        │   │
│ │ ⚡ Recomendação: Reutilizar este formato UGC...                     │ │
│ └─────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
│ ┌─────────────────────────────────────────────────────────────────────┐ │
│ │ ⚠ Atenção                                       2.1x -47% vs bench │ │
│ │ Queda de performance detectada                                      │ │
│ │ AD05 (CARROSSEL PROMO) teve ROAS de apenas 2.1x...                 │ │
│ │ ⚡ Recomendação: Pausar creative temporariamente...                 │ │
│ └─────────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## 5. Componentes Principais

### 5.1 `CreativeRadarFilters.tsx`
- Select de Período (7d, 14d, 30d, Custom)
- Select de Campanha (filtrado dos dados)
- Select de Conjunto de Anúncios (cascata da campanha)
- Dropdown de Métricas Visíveis (multi-select checkboxes)
- Select de Métrica Principal (single select)

### 5.2 `CreativeRadarSummaryCards.tsx`
- 5 cards com métricas agregadas
- CTR (Link) Médio, TSR Médio, ROAS Médio, Vendas (Receita), Compras
- Cada card com valor, delta vs período anterior, sparkline opcional

### 5.3 `CreativeCard.tsx`
- Card individual por criativo/anúncio
- Thumbnail com badge de formato (Video/Image/Carousel)
- Métricas em lista ordenável (drag-and-drop usando @dnd-kit)
- Métrica principal destacada com cor baseada em benchmark
- Suporte a reordenação global (quando reordena em um card, aplica a todos)

### 5.4 `CreativeMetricRow.tsx`
- Linha individual de métrica
- Handle de drag
- Label + Valor formatado
- Destaque de cor quando é métrica principal

### 5.5 `CreativeRadarAIInsights.tsx`
- Seção de análise IA seguindo padrão existente
- 4 cards de insight (Destaque, Atenção, Oportunidade, Melhoria)
- Cada card com badge, título, descrição, recomendação

---

## 6. Edge Function: `generate-creative-insights`

**Prompt especializado (Head de Mídia Paga):**

```text
Você é um Head de Mídia Paga (10+ anos) focado em alta performance, escala sustentável e redução de desperdício. 
Você está dentro do app “Creative Radar” e deve analisar dados de criativos e gerar decisões objetivas.

OBJETIVO
Transformar os dados do painel em:
1) Diagnóstico do período (saúde do mix criativo)
2) Identificação de vencedores, perdedores e oportunidades
3) Plano de ação com prioridades (o que fazer hoje, nesta semana, neste mês)
4) Recomendações de testes criativos com hipóteses claras
5) Regras de orçamento (scale up / scale down) e critérios de pausa

ENTRADA (será fornecida em JSON)
- context: {org, account, period, creativeTypeFilter, adAccountFilter, primaryMetric}
- kpis: {ctr_link_avg, tsr_avg, roas_avg, revenue, purchases, deltas_vs_prev_period}
- creatives: lista de objetos por criativo:
  {creative_id, name, format(video/image/carousel), template_tag(optional: ugc/produto_hero/apresentacao/story/lifestyle/promo/etc),
   spend, purchases, revenue(optional), roas, tsr, ctr_all(optional), ctr_link, cpc_link(optional), cpa(optional), frequency(optional),
   last_7d(optional), prev_7d(optional)}
- time_series (opcional): métricas diárias agregadas e por criativo
- benchmarks (opcional): valores de referência do negócio ou categoria (ex.: ROAS alvo, CPA alvo, TSR mínimo)

REGRAS DE ANÁLISE (OBRIGATÓRIAS)
1) Não confunda “atenção” com “venda”. Sempre separe:
   - Topo: TSR (Thumb-stop) / hook
   - Meio: CTR link / intenção
   - Fundo: ROAS / compras / receita
2) Sempre valide eficiência com gasto:
   - Um criativo com ROAS alto e gasto baixo pode ser “fragilmente vencedor”.
   - Um criativo com ROAS mediano e gasto alto pode estar carregando volume.
3) Classifique criativos em 6 categorias:
   A) Campeões (alto ROAS + bom volume)
   B) Promissores (alto ROAS, pouco gasto)
   C) Bons de Hook (TSR alto, ROAS fraco) -> ajustar oferta/CTA/página
   D) Bons de Clique (CTR alto, ROAS fraco) -> desalinhamento promessa/página/preço
   E) Fadiga (queda em 7 dias vs baseline)
   F) Desperdício (baixo ROAS e sem sinais positivos)
4) Detecte “queda de performance” usando comparação:
   - últimos 7 dias vs 7 dias anteriores (quando disponível)
   - ou vs média do período (fallback)
5) Sempre proponha ações com critérios numéricos:
   - Quando pausar
   - Quando escalar
   - Quando duplicar / variar
6) Se algum dado crítico estiver faltando (ex.: spend por criativo, ROAS, CTR link), você NÃO para.
   Você continua com o que tem e cria um bloco “Dados faltantes para elevar a precisão”, listando exatamente o que precisa.

SAÍDA (FORMATO FIXO)
Responda sempre em português, objetivo e operacional, com este formato:

[1] LEITURA RÁPIDA DO PAINEL
- 3 bullets: o que está indo bem, o que está travando, o risco oculto.

[2] DIAGNÓSTICO DO MIX CRIATIVO
- Padrões por formato (vídeo vs imagem vs carrossel)
- Padrões por template (UGC, produto hero, apresentação, promo, lifestyle)
- Gargalo dominante (Hook / Clique / Conversão)

[3] RANKING OPERACIONAL (TOP AÇÕES)
Liste até 10 criativos com:
- Ação: ESCALAR / MANTER / VARIAR / REDIRECIONAR / PAUSAR
- Por quê (1 frase)
- Regra (ex.: “Escalar +20% ao dia enquanto ROAS >= X e CPA <= Y e freq <= Z”)

[4] OPORTUNIDADES (ALAVANCAS)
- 3–5 oportunidades com impacto estimado (alto/médio/baixo) e esforço (baixo/médio/alto).

[5] PLANO DE TESTES (CRIATIVO)
Crie 6–12 testes com:
- Hipótese
- O que mudar (hook, prova, oferta, CTA, edição, formato)
- Métrica líder (TSR/CTR/ROAS)
- Critério de sucesso e corte (ex.: TSR >= X em 1.000 impressões; CTR link >= Y; ROAS >= Z após N compras)

[6] REGRAS DE ORÇAMENTO E ROTINA (SOP)
- Regras de scale (horiz/vert)
- Regras de pausa
- Rotina semanal: “segunda revisão de hook”, “quarta de variações”, “sexta de corte”

[7] DADOS FALTANTES (SE HOUVER)
- Liste os campos que faltaram e como isso mudaria a decisão.

TOM E POSTURA
- Você fala como executivo técnico: direto, sem floreio, mas didático.
- Evite “talvez”. Faça recomendações com condições.
- Use melhores práticas de Meta Ads/paid social: iteração rápida, testes controlados, variações de criativo, controle de fadiga, leitura por estágio do funil.

AGORA ANALISE OS DADOS A SEGUIR (JSON)
```json
{
  "highlights": [
    {
      "type": "destaque|atencao|oportunidade|melhoria",
      "title": "string",
      "description": "string",
      "metric_value": "string",
      "metric_comparison": "string",
      "recommendation": "string",
      "creative_id": "string|null"
    }
  ],
  "ranking": [
    {
      "creative_id": "string",
      "action": "ESCALAR|MANTER|VARIAR|REDIRECIONAR|PAUSAR",
      "reason": "string",
      "rule": "string"
    }
  ]
}
```

---

## 7. Hook: `useCreativeMetricsConfig`

Gerencia configuração de métricas visíveis e ordenação.

**Estado persistido em localStorage:**
```typescript
interface MetricsConfig {
  visibleMetrics: string[];
  primaryMetric: string;
  metricOrder: string[];
}
```

**Métricas disponíveis:**
- `ctr_all` - CTR (Todos)
- `purchases` - Compras/Resultado
- `tsr` - TSR (Thumb Stop)
- `ctr_link` - CTR Link Click
- `spend` - Investimento
- `roas` - ROAS
- `connect_rate` - Connect Rate
- `conv_rate` - Taxa de Conversão
- `video_play_rate` - Play de Vídeo / Impressões
- `video_3s_rate` - Play 3s / Impressões
- `thruplay_rate` - ThruPlays / Impressões

---

## 8. Atualizações no Sidebar

Adicionar novo item no grupo "Social" (ou criar grupo "Criativos"):

```typescript
// Em accountNavGroups (AppLayout.tsx)
{
  id: "social",
  label: "Social",
  icon: Instagram,
  items: [
    { path: "social-consulting", label: "Social Consulting", icon: Instagram },
    { path: "social-content", label: "Conteúdo Social", icon: LayoutGrid, isNew: true },
    { path: "creative-radar", label: "Creative Radar", icon: Radar, isNew: true }, // NOVO
  ],
},
```

---

## 9. Rota no App.tsx

```typescript
<Route 
  path="/app/org/:orgId/account/:accountId/creative-radar" 
  element={<ProtectedRoute><CreativeRadarPage /></ProtectedRoute>} 
/>
```

---

## Arquivos a Criar

| Arquivo | Tipo | Descricao |
|---------|------|-----------|
| `src/pages/app/CreativeRadarPage.tsx` | Page | Página principal |
| `src/components/creative/CreativeRadarFilters.tsx` | Component | Filtros e config |
| `src/components/creative/CreativeRadarSummaryCards.tsx` | Component | Cards de resumo |
| `src/components/creative/CreativeCard.tsx` | Component | Card de criativo |
| `src/components/creative/CreativeMetricRow.tsx` | Component | Linha de métrica |
| `src/components/creative/CreativeRadarAIInsights.tsx` | Component | Insights IA |
| `src/components/creative/index.ts` | Barrel | Exports |
| `src/hooks/useCreativeRadar.ts` | Hook | Dados e lógica |
| `src/hooks/useCreativeMetricsConfig.ts` | Hook | Config métricas |
| `supabase/functions/sync-meta-ads-creatives/index.ts` | Edge Function | Sync Meta |
| `supabase/functions/generate-creative-insights/index.ts` | Edge Function | IA insights |

## Arquivos a Modificar

| Arquivo | Alteracao |
|---------|-----------|
| `src/App.tsx` | Adicionar rota creative-radar |
| `src/components/layouts/AppLayout.tsx` | Adicionar item no menu Social |
| DB Migration | Criar tabela meta_ad_insights |

---

## Secao Tecnica

### Benchmarks para Destaque de Métrica Principal

```typescript
const CREATIVE_BENCHMARKS = {
  ctr_link: { low: 0.5, avg: 1.0, high: 2.0 },
  tsr: { low: 30, avg: 50, high: 70 },
  roas: { low: 2.0, avg: 3.5, high: 5.0 },
  connect_rate: { low: 20, avg: 40, high: 60 },
  conv_rate: { low: 1.0, avg: 2.5, high: 5.0 },
};
```

### Drag-and-Drop para Reordenação

Usando `@dnd-kit` já instalado:
- `DndContext` wrapper no nível da página
- `SortableContext` + `useSortable` para cada métrica
- Ao reordenar, atualiza `metricOrder` no hook de config
- Todos os cards usam a mesma ordem (estado compartilhado)

### Persistência de Configuração

```typescript
// useCreativeMetricsConfig.ts
const STORAGE_KEY = "creative-radar-config";

// Salvar em localStorage por account_id
localStorage.setItem(
  `${STORAGE_KEY}-${accountId}`,
  JSON.stringify(config)
);
```

---

## Resultado Esperado

1. Nova página "Creative Radar" acessível via menu Social
2. Cards de resumo com métricas agregadas de criativos Meta Ads
3. Grid de cards de criativos com thumbnail e métricas
4. Filtros por campanha, conjunto de anúncios e período
5. Dropdown para ativar/desativar métricas visíveis
6. Select para escolher métrica principal (destacada com cor)
7. Drag-and-drop para reordenar métricas (sincronizado entre cards)
8. Seção de Insights IA com análise especializada de mídia paga
