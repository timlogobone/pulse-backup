
## Reformular a aba "Resumo 12 Meses"

### Mudancas solicitadas

1. **Diferenciar CPA de CAC** -- CPA = spend/orders (custo por aquisicao de pedido), CAC = spend/clientes novos (custo por cliente novo no periodo)
2. **Tabela-heatmap consolidada** no topo com valores numericos mes a mes
3. **Variacao MoM (mes a mes)** como badges nos graficos

---

### 1. Corrigir CAC no hook `useMonthlyTrends`

Atualmente CPA e CAC sao identicos (`spend / orders`). O CAC correto precisa do numero de **clientes novos** no mes (primeira compra).

**Abordagem:** Buscar da tabela `ecommerce_orders` os pedidos pagos dos ultimos 12 meses, agrupar por `customer_email` e identificar a primeira compra de cada cliente. Clientes cuja primeira compra cai num determinado mes sao "novos" daquele mes.

Alternativamente, usar `customer_rfv_summary.first_order_date` que ja tem a data da primeira compra de cada cliente -- mais eficiente.

**Calculo:**
- `newCustomers[mes]` = count de clientes em `customer_rfv_summary` onde `first_order_date` cai naquele mes
- `CAC = spend / newCustomers` (se newCustomers > 0)

**Arquivo:** `src/hooks/useMonthlyTrends.ts`
- Adicionar query a `customer_rfv_summary` buscando `customer_email, first_order_date`
- Agrupar por mes/ano para contar clientes novos
- Adicionar campo `newCustomers` ao `MonthlyTrendData`
- Recalcular `cac = spend / newCustomers`

### 2. Tabela-heatmap consolidada

Novo componente `MonthlyTrendsHeatmapTable` renderizado acima dos graficos, contendo:

- **Linhas**: metricas (Faturamento, Sessoes, Pedidos, ROAS, Ticket, Conv Rate, CPS, CPA, CAC, Investimento)
- **Colunas**: cada mes dos ultimos 12
- **Celulas**: valor numerico formatado com cor de fundo em gradiente (heatmap)
  - Verde para melhores valores, vermelho para piores (invertido para metricas de custo CPA/CPS/CAC)
- Scroll horizontal em mobile

**Logica de cor:**
- Para cada metrica, normalizar os valores dos 12 meses entre 0-1
- Mapear para gradiente verde-amarelo-vermelho
- Inverter para metricas onde menor e melhor (CPS, CPA, CAC)

**Arquivo novo:** `src/components/overview/MonthlyTrendsHeatmapTable.tsx`

### 3. Variacao MoM nos graficos

Adicionar ao `ChartCard` existente um badge no header mostrando a variacao percentual do ultimo mes em relacao ao anterior.

- Usar o componente `VariationBadge` ja existente em `src/components/shared/VariationBadge.tsx`
- Inverter cores para metricas de custo (CPS, CPA, CAC) -- quando diminui, e positivo

**Arquivo:** `src/components/overview/MonthlyTrendsSection.tsx`
- Adicionar propriedade `invertDelta` ao `CHART_CONFIGS`
- Calcular valor do ultimo e penultimo mes
- Renderizar `VariationBadge` no header de cada card

### 4. Remover duplicata e reorganizar

- Remover o chart "CAC" dos `CHART_CONFIGS` se for identico ao CPA (ja que agora serao diferentes)
- Na verdade manter ambos, pois agora tem calculos distintos
- Organizar graficos em grid 2 colunas (`grid grid-cols-1 md:grid-cols-2`) para reduzir scroll

---

### Secao tecnica

**Arquivos editados:**
- `src/hooks/useMonthlyTrends.ts` -- adicionar query `customer_rfv_summary`, calcular `newCustomers` por mes, corrigir CAC
- `src/components/overview/MonthlyTrendsSection.tsx` -- adicionar MoM badges, reorganizar grid 2 colunas, importar heatmap
- **Novo:** `src/components/overview/MonthlyTrendsHeatmapTable.tsx` -- tabela com valores numericos e cores heatmap

**Fluxo de dados:**
```text
useMonthlyTrends
  |-- monthly_kpi_summary (sessoes, pedidos, receita, spend)
  |-- customer_rfv_summary (first_order_date -> new customers por mes)
  |
  v
MonthlyTrendData[] (com newCustomers e CAC corrigido)
  |
  |-- MonthlyTrendsHeatmapTable (tabela numerica com cores)
  |-- ChartCard[] em grid 2col (com MoM badge no header)
```

**Propriedades do heatmap:**
- Metricas "maior melhor": Faturamento, Sessoes, Pedidos, ROAS, Ticket, Conv Rate
- Metricas "menor melhor" (cores invertidas): CPS, CPA, CAC, Investimento
- Formato numerico: moeda com 2 decimais, percentuais com 2 decimais, inteiros sem decimais
