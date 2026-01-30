
# Plano: Páginas Avançadas de Cohort e Retenção

## Visão Geral

Implementar duas páginas dedicadas com análises avançadas que vão além do que já existe na aba Clientes:

1. **Análise de Cohort** - Visualizações evolutivas e comparativas
2. **Retenção Avançada** - Predição de churn e benchmarks

---

## Página 1: Análise de Cohort (/account/:id/cohort)

### 1.1 Heatmap Evolutivo de Cohorts
Matriz visual mostrando a evolução mês a mês:
- Eixo Y: Mês de aquisição (cohort)
- Eixo X: Meses desde primeira compra (M0, M1, M2... M12)
- Cor: % de clientes que compraram naquele período
- Similar a: planilha de cohort clássica com cores de calor

### 1.2 Curvas de Sobrevivência (Kaplan-Meier simplificado)
Gráfico de linhas mostrando:
- X: Dias/meses desde primeira compra
- Y: % de clientes ainda ativos
- Múltiplas linhas por cohort para comparação
- Identificar onde a curva "despenca"

### 1.3 LTV por Cohort
Gráfico de barras/linhas mostrando:
- Comparação de LTV médio entre cohorts
- Evolução do LTV ao longo do tempo
- Identificar quais cohorts são mais valiosos

### 1.4 Insights de IA
- Análise cognitiva comparando cohorts
- Identificação de padrões sazonais
- Recomendações de ação

---

## Página 2: Retenção Avançada (/account/:id/retention)

### 2.1 Predição de Churn
Score de risco por cliente baseado em:
- Recência (dias desde última compra)
- Frequência histórica vs atual
- Ticket médio vs histórico
- Classificação: Alto Risco / Médio Risco / Baixo Risco

### 2.2 Benchmark de Retenção
Comparativo mostrando:
- Melhor mês de retenção vs pior mês
- Gap de performance
- Análise do que diferenciou os períodos

### 2.3 Retenção por Categoria de Produto
Tabela/gráfico mostrando:
- Taxa de recompra por categoria
- Quais categorias geram mais recompras
- Cross-sell opportunities

### 2.4 Insights de IA
- Diagnóstico de saúde da retenção
- Ações prioritárias para winback
- Playbooks automatizados

---

## Dados Necessários

### Já disponíveis:
- `customer_rfv_summary` - dados RFV por cliente
- `customer_cohort_summary` - dados de cohort mensais
- `ecommerce_orders` - pedidos para análise granular

### Precisamos calcular:
- Retenção mês-a-mês por cohort (M0-M12)
- Score de churn por cliente
- Retenção por categoria de produto

---

## Arquivos a Criar

### Página Cohort:
1. `src/pages/app/CohortPage.tsx` - Página principal
2. `src/components/cohort/CohortHeatmap.tsx` - Heatmap evolutivo
3. `src/components/cohort/SurvivalCurve.tsx` - Curvas de sobrevivência
4. `src/components/cohort/CohortLTVChart.tsx` - LTV por cohort
5. `src/components/cohort/CohortAIInsights.tsx` - Insights de IA

### Página Retenção:
1. `src/pages/app/RetentionPage.tsx` - Página principal
2. `src/components/retention/ChurnPrediction.tsx` - Score de churn
3. `src/components/retention/RetentionBenchmark.tsx` - Benchmark
4. `src/components/retention/CategoryRetention.tsx` - Por categoria
5. `src/components/retention/RetentionAIInsights.tsx` - Insights IA

### Hooks:
1. `src/hooks/useCohortAnalysis.ts` - Dados de cohort avançado
2. `src/hooks/useChurnPrediction.ts` - Cálculo de churn
3. `src/hooks/useCategoryRetention.ts` - Retenção por categoria

---

## Ordem de Implementação

### Fase 1: Estrutura Base
1. Criar páginas e rotas
2. Atualizar sidebar (remover "Em breve")

### Fase 2: Cohort Page
1. Heatmap evolutivo
2. Curvas de sobrevivência
3. LTV por cohort
4. Insights de IA

### Fase 3: Retention Page
1. Predição de churn
2. Benchmark de retenção
3. Retenção por categoria
4. Insights de IA

---

## Estimativa

- Complexidade: Alta
- Componentes: ~12 novos arquivos
- Hooks: ~3 novos
- Edge Functions: Possivelmente 1 para insights de IA dedicado
