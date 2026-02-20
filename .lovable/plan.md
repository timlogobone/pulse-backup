

# Transformacao do Google Ads Tab e Visao Unificada

## Diagnostico: O que esta errado hoje

### Google Ads Tab
- Mostra **apenas 3 KPIs** (Spend, Conversoes, CPA) com um card cinza dizendo "Dados limitados"
- Zero graficos, zero tendencias, zero diagnosticos
- O usuario olha e pensa "isso nao serve pra nada"
- **Porem**: o sync ja busca **clicks, impressions e purchases** da API mas so salva spend e conversoes no banco. Dados estao sendo jogados fora

### Visao Unificada
- Mostra 4 cards genericos + 2 cards estaticos com numeros soltos
- Nenhuma comparacao temporal, nenhum grafico, nenhum diagnostico
- Nao tem Health Score, nao tem alertas, nao tem IA Cognitiva contextualizada
- E basicamente uma soma dos dois canais sem nenhum insight

---

## Plano de Acao

### Fase 1: Expandir os dados do Google Ads no banco

**Migracao SQL**: Adicionar colunas `clicks_google` e `impressions_google` na tabela `kpi_daily`.

**Edge Function `sync-google_ads`**: Ja busca clicks e impressions, basta salvar nas novas colunas durante o upsert.

### Fase 2: Enriquecer o hook `useGoogleAdsAnalysis`

Expandir o `GoogleAdsKpis` para incluir:
- `clicks`, `impressions`, `ctr`, `cpc` (calculados)
- Serie temporal diaria (`dailySeries`) com spend, conversoes, CPA, clicks, impressions por dia
- KPIs de comparacao com delta

### Fase 3: Redesenhar a aba Google Ads

Remover o card "Dados limitados" e substituir por um dashboard completo:

1. **Health Score Google** (componente reutilizavel)
   - Calculo baseado em: CPA trend (40%), Volume conversoes (30%), CTR (15%), Eficiencia spend (15%)
   - Gauge circular identico ao do Meta

2. **Alertas Automaticos Google**
   - CPA subindo > 20% vs anterior
   - Conversoes caindo > 15%
   - CTR abaixo de 1%
   - Spend sem conversoes (dias com spend > 0 e conversoes = 0)

3. **6 KPI Cards** com delta e tooltips educativos
   - Investimento, Conversoes, CPA, Cliques, Impressoes, CTR

4. **Grafico de Tendencia Diaria** (linha dupla)
   - Eixo esquerdo: Spend (area)
   - Eixo direito: CPA (linha)
   - Mostra visualmente a eficiencia ao longo do tempo

5. **Scatter Spend vs CPA** (reutilizar logica do Meta)
   - Cada ponto = 1 dia
   - Identificar dias de desperdicio (alto spend, alto CPA)

6. **IA Cognitiva Google** (reutilizar CognitiveAICardAds)
   - Contexto especifico de Google Ads no prompt

### Fase 4: Redesenhar a Visao Unificada

1. **Health Score Unificado**
   - Media ponderada pelo spend: (scoreMeta * spendMeta + scoreGoogle * spendGoogle) / totalSpend
   - Mostra score de cada canal ao lado

2. **Alertas Cross-Channel**
   - "Meta com ROAS 4.2 vs Google CPA R$45 -- considere realocar budget"
   - "Google sem conversoes nos ultimos 3 dias, Meta estavel -- pausar Google?"
   - Deteccao de desbalanceamento de mix (>80% num canal)

3. **KPI Cards Comparativos** (2 linhas)
   - Linha 1: Totais (Spend Total, Receita Total, ROAS Blended, CPA Blended)
   - Linha 2: Por canal com mini-barras de proporcao visual

4. **Grafico de Empilhamento Temporal** (Stacked Area)
   - Eixo X: dias
   - Areas empilhadas: Spend Meta + Spend Google
   - Linha overlay: ROAS blended
   - Permite ver evolucao do mix ao longo do tempo

5. **Tabela de Eficiencia Cruzada**
   - Comparacao lado-a-lado: Meta vs Google
   - Metricas: Spend, Conversoes, CPA, CTR, Custo por Sessao
   - Semaforo (verde/amarelo/vermelho) em cada metrica
   - Recomendacao automatica: "Escalar Meta" ou "Realocar para Google"

6. **Motor de Recomendacao de Alocacao**
   - Baseado em CPA e ROAS dos ultimos 7 dias
   - Calcula alocacao otima sugerida (ex: "Sugestao: 70% Meta / 30% Google")
   - Mostra alocacao atual vs sugerida com barra visual

7. **IA Cognitiva Unificada**
   - Prompt enriquecido com contexto cross-channel
   - Foco em arbitragem entre canais e decisao de budget

---

## Detalhes Tecnicos

### Arquivos modificados:

1. **Migracao SQL** -- adicionar `clicks_google BIGINT DEFAULT 0` e `impressions_google BIGINT DEFAULT 0` em `kpi_daily`

2. **`supabase/functions/sync-google_ads/index.ts`** -- salvar clicks e impressions nas novas colunas

3. **`src/hooks/useGoogleAdsAnalysis.ts`** -- expandir para buscar clicks/impressions, calcular CTR/CPC, gerar dailySeries

4. **`src/hooks/useAdsOverview.ts`** -- expandir para gerar dailySeries unificada e calcular metricas blended

5. **`src/components/ads/GoogleAdsHealthScore.tsx`** (novo) -- Health Score para Google

6. **`src/components/ads/GoogleAdsAlertBanner.tsx`** (novo) -- Alertas automaticos Google

7. **`src/components/ads/GoogleAdsKpiCards.tsx`** (novo) -- 6 KPI cards com tooltips

8. **`src/components/ads/GoogleAdsTrendChart.tsx`** (novo) -- Grafico Spend + CPA diario

9. **`src/components/ads/GoogleAdsSpendCpaScatter.tsx`** (novo) -- Scatter spend vs CPA

10. **`src/components/ads/UnifiedHealthScore.tsx`** (novo) -- Score ponderado cross-channel

11. **`src/components/ads/UnifiedAlertBanner.tsx`** (novo) -- Alertas de arbitragem entre canais

12. **`src/components/ads/UnifiedSpendStackChart.tsx`** (novo) -- Area empilhada temporal

13. **`src/components/ads/UnifiedEfficiencyTable.tsx`** (novo) -- Tabela comparativa com semaforos

14. **`src/components/ads/UnifiedAllocationEngine.tsx`** (novo) -- Motor de alocacao sugerida

15. **`src/pages/app/AdsPage.tsx`** -- GoogleAdsTab e UnifiedTab reescritos com novos componentes

16. **`src/pages/app/ads/AdsOverviewPage.tsx`** -- Atualizado com mesmos componentes da UnifiedTab

17. **`src/components/ads/index.ts`** -- Exportar novos componentes

### Dependencias: Nenhuma nova. Usa recharts, lucide-react e componentes UI existentes.
