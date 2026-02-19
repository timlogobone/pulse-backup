

## Novo Submenu Ads -- Cockpit de Decisao Estrategica

### Visao Geral

Criar uma nova area "Ads" no menu lateral, separada de "Criativos", com foco em analise estrategica de campanhas pagas e IA Cognitiva. A implementacao sera dividida em fases para manter a qualidade e evitar problemas.

---

### Fase 1 (esta implementacao): Meta Ads + Estrutura Base

Dado que o Google Ads nao possui dados detalhados por campanha/anuncio no banco (so `spend_google` agregado no `kpi_daily`), a Fase 1 foca no Meta Ads onde temos dados ricos na tabela `meta_ad_insights`, e cria a estrutura para a "Visao Unificada" com os dados agregados de ambos os canais.

---

### Mudancas no Menu Lateral

**Antes:**
- Analisar > Ads / Criativos (creative-radar)

**Depois:**
- Analisar > Creative Radar (mantido como esta)
- **Ads (novo grupo)**
  - Meta Ads (`/account/:id/ads/meta`)
  - Google Ads (`/account/:id/ads/google`) -- placeholder com dados agregados do `kpi_daily`
  - Visao Unificada (`/account/:id/ads/overview`)

---

### Novas Rotas

| Rota | Pagina | Descricao |
|------|--------|-----------|
| `/account/:accountId/ads/meta` | `MetaAdsPage` | Dashboard completo Meta Ads |
| `/account/:accountId/ads/google` | `GoogleAdsPage` | Dashboard Google Ads (dados agregados) |
| `/account/:accountId/ads/overview` | `AdsOverviewPage` | Visao unificada Meta + Google |

---

### Componentes Compartilhados a Criar

#### 1. `AdsKpiCards` -- Termometro de Execucao
Cards com VS comparativo para: Investimento, Impressoes, Alcance, Frequencia, CPM, Cliques, CTR, Cliques Link, CTR Link, ThumbStop Ratio, Vendas, Receita, ROAS, CPA, Hook/Connect Rate, CPS.

- Recebe dados do hook + periodo de comparacao
- Reutiliza logica de comparacao ja existente (none/equivalent/same_month/etc.)

#### 2. `AdsTimeSeriesCharts` -- Diagnostico de Criativos
Graficos de linha ao longo do tempo:
- CPM
- CTR Link
- ThumbStop Ratio
- Hook/Connect Rate
- Frequencia

#### 3. `TopCreativesTable` -- Tabela de Decisao
Tabela com colunas: Criativo, Campanha, Spend, Revenue, ROAS, CTR Link, CPM, ThumbStop, Hook/Connect, CPA, Frequencia, Status IA (Escalar/Manter/Ajustar/Pausar), Motivo IA, Acao IA.

- Filtros por campanha, conjunto, busca
- Classificacao por qualquer coluna
- IA preenche Status/Motivo/Acao via chamada ao edge function

#### 4. `AdsWeeklyAccordion` -- Semana a Semana
Acordeoes W1-W4 (fixas: 1-7, 8-14, 15-21, 22-fim) com:
- Cards semanais: Spend, Revenue, ROAS, CPA, CPM, CTR Link, ThumbStop, Hook/Connect
- Diagnostico IA da semana (o que mudou vs anterior + acao)

#### 5. `AdsDecisionTree` -- Causas Provaveis
Arvore de decisao estilo KPI Tree:
- ROAS caiu -> CPM? CTR? CVR? Ticket?
- CTR caiu -> criativo saturou? hook fraco? publico errado?
- CPM subiu -> leilao? segmentacao? criativo? frequencia?

Entrega 3-5 hipoteses em ordem de probabilidade baseado nos deltas das metricas.

#### 6. `CognitiveAICardAds` -- IA Cognitiva
Card com botao "Gerar Analise" que chama o edge function `generate-ads-insights`. Formato fixo:
- Resumo executivo (6 linhas)
- Diagnostico por canal
- Onde esta o problema (1 categoria)
- Top 5 acoes praticas (P0/P1/P2)
- Recomendacoes de orcamento
- Ideias de teste
- Checklist 24h / 7 dias

Sempre cita conta, periodo e comparativo.

---

### Hooks a Criar

#### `useMetaAdsAnalysis`
Busca dados de `meta_ad_insights` para o periodo selecionado, agrega por dia e por criativo. Usa paginacao (`fetchAllRows`) para garantir todos os registros. Retorna:
- KPIs agregados com deltas
- Serie temporal diaria
- Dados por criativo (para tabela)
- Dados semanais (W1-W4)

#### `useGoogleAdsAnalysis`
Busca dados de `kpi_daily` (campos `spend_google`, `conversoes_google`) para o periodo. Retorna KPIs agregados. Dados limitados ate que haja tabela detalhada.

#### `useAdsOverview`
Combina Meta + Google para visao unificada. Calcula mix ideal sugerido.

#### `useAdsCognitive`
Hook para chamar o edge function `generate-ads-insights` com o payload completo.

---

### Edge Function: `generate-ads-insights`

Nova edge function com o prompt completo fornecido pelo usuario (Analista Senior de Ads). Recebe:
- `account_name`, `currency`, `timezone`, `period_label`
- Metricas Meta e Google
- Breakdowns por campanha/conjunto/anuncio
- Funil do site (se existir)
- Comparativos

Retorna resposta estruturada via tool calling com as 7 secoes.

---

### Detalhes Tecnicos

**Arquivo: `src/components/layouts/AccountLayout.tsx`**
- Separar "Ads / Criativos" em dois itens no grupo "Analisar":
  - `creative-radar` -> "Creative Radar" (manter)
  - Novo grupo "Ads" com 3 subitens (meta, google, overview)
- Adicionar icone `Megaphone` ou `BarChart3` para o grupo Ads

**Arquivo: `src/App.tsx`**
- Adicionar 3 novas rotas com `AccountProtectedRoute`

**Novos arquivos:**
- `src/pages/app/ads/MetaAdsPage.tsx`
- `src/pages/app/ads/GoogleAdsPage.tsx`
- `src/pages/app/ads/AdsOverviewPage.tsx`
- `src/components/ads/AdsKpiCards.tsx`
- `src/components/ads/AdsTimeSeriesCharts.tsx`
- `src/components/ads/TopCreativesTable.tsx`
- `src/components/ads/AdsWeeklyAccordion.tsx`
- `src/components/ads/AdsDecisionTree.tsx`
- `src/components/ads/CognitiveAICardAds.tsx`
- `src/components/ads/AdsDateFilters.tsx`
- `src/components/ads/index.ts`
- `src/hooks/useMetaAdsAnalysis.ts`
- `src/hooks/useGoogleAdsAnalysis.ts`
- `src/hooks/useAdsOverview.ts`
- `src/hooks/useAdsCognitive.ts`
- `supabase/functions/generate-ads-insights/index.ts`

**Paginacao de dados (meta_ad_insights):**
Usar `fetchAllRows` para buscar todos os registros de `meta_ad_insights` no periodo, evitando o limite de 1000 linhas.

**Semanas fixas (padrao do projeto):**
W1 (1-7), W2 (8-14), W3 (15-21), W4 (22-fim do mes).

**Comparativo:**
Reutilizar a mesma logica de `OverviewPage` (none/equivalent/same_month/same_year/avg_mtd/avg_ytd).

---

### Google Ads -- Limitacao Atual

A tabela `meta_ad_insights` so existe para Meta. Para Google Ads, os dados estao:
- `kpi_daily.spend_google` e `kpi_daily.conversoes_google` (agregado diario)
- `ads_spend_by_region` com `provider = 'google_ads'` (regional)

A pagina Google Ads tera KPIs agregados (spend, conversoes, CPA) mas sem breakdown por campanha/anuncio. Uma mensagem informara que dados detalhados requerem integracao futura com a API direta do Google Ads.

---

### Ordem de Implementacao

1. Criar edge function `generate-ads-insights` com o prompt completo
2. Criar hooks (`useMetaAdsAnalysis`, `useGoogleAdsAnalysis`, `useAdsOverview`, `useAdsCognitive`)
3. Criar componentes compartilhados (AdsKpiCards, TopCreativesTable, AdsWeeklyAccordion, AdsDecisionTree, CognitiveAICardAds, AdsTimeSeriesCharts)
4. Criar paginas (MetaAdsPage, GoogleAdsPage, AdsOverviewPage)
5. Atualizar menu lateral e rotas

**Nota:** Devido ao tamanho desta feature, a implementacao sera feita de forma incremental. A primeira iteracao foca na pagina Meta Ads completa + estrutura base. As paginas Google Ads e Visao Unificada terao uma versao funcional mas mais enxuta inicialmente.

