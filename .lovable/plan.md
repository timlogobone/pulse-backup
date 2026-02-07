
# Página "Performance Regional de Ads"

## Visão Geral

Transformar o card "Margem Ads por UF" em uma página dedicada dentro do grupo **Analisar**, seguindo o layout de referência fornecido. A página será um dashboard completo de análise de performance de anúncios por estado/região, com foco em métricas de eficiência de investimento.

---

## Arquitetura da Solução

### Novo Hook: `useRegionalAdsPerformance.ts`

Expande o hook existente `useAdsMarginByState` para calcular métricas adicionais:

| Métrica | Descrição | Cálculo |
|---------|-----------|---------|
| **Vendas (R$)** | Receita total do estado | `SUM(total)` de `ecommerce_orders` |
| **Pedidos** | Quantidade de compras | `COUNT(*)` de `ecommerce_orders` |
| **Investimento (R$)** | Gasto estimado em ads | Proporcional à receita × `spend` total |
| **ROAS** | Retorno sobre investimento | `revenue / estimatedSpend` |
| **Margem (%)** | Margem após investimento | `(revenue - spend) / revenue × 100` |
| **Novos Clientes** | Clientes que fizeram 1ª compra no período | Cruzamento com `customer_rfv_summary.first_order_date` |
| **CAC** | Custo de aquisição de cliente | `spend / novos_clientes` |
| **CPA** | Custo por aquisição (pedido) | `spend / orders` |
| **Ticket Médio** | Valor médio por pedido | `revenue / orders` |
| **Sessões** | Tráfego por UF | De `kpi_daily_by_region` |
| **Taxa de Conversão** | Eficiência de tráfego | `orders / sessions × 100` |

### Fontes de Dados

```text
┌─────────────────────────┐
│   ecommerce_orders      │ → Receita, pedidos, estado (raw_data.endereco.uf)
└───────────┬─────────────┘
            │
┌───────────▼─────────────┐
│   customer_rfv_summary  │ → Identificar novos clientes (first_order_date)
└───────────┬─────────────┘
            │
┌───────────▼─────────────┐
│   kpi_daily             │ → Investimento total (spend)
└───────────┬─────────────┘
            │
┌───────────▼─────────────┐
│   kpi_daily_by_region   │ → Sessões por UF
└─────────────────────────┘
```

---

## Estrutura da Página

### 1. Header + Filtros

- **Período:** Seletor de dias (30, 60, 90, 180 dias)
- **Região:** Filtro de região geográfica (Todas, Norte, Nordeste, Centro-Oeste, Sudeste, Sul)
- **Busca:** Campo para buscar UF específica

### 2. KPIs Summary Cards (6 cards)

| Card | Valor | Comparativo |
|------|-------|-------------|
| Vendas (R$) | Total de receita | vs. período anterior |
| Compras | Total de pedidos | vs. período anterior |
| Investimento (R$) | Total de spend | vs. período anterior |
| ROAS (x) | ROAS médio | vs. período anterior |
| Margem (%) | Margem média | vs. período anterior |
| CAC (R$) | CAC médio | vs. período anterior |

### 3. Tabela Principal "Performance por UF"

| UF | Vendas (R$) | Compras | Investimento (R$) | ROAS (x) | Margem (%) | CAC (R$) | Ações |
|----|-------------|---------|-------------------|----------|------------|----------|-------|
| SP | R$ 1.234.560 | 798 | R$ 257.600 | 4,89x | 18,2% | R$ 316 | ⋯ |
| ... | ... | ... | ... | ... | ... | ... | ... |

**Funcionalidades:**
- Ordenação por qualquer coluna
- Cores de margem: Verde (>20%), Amarelo (10-20%), Vermelho (<10%)
- Linha TOTAL no final
- Contador: "Mostrando 27 resultados"
- Clique na linha abre modal de detalhes

### 4. Modal de Detalhes do Estado

**Ao clicar em um estado, abre um Sheet/Dialog com:**

#### Seção 1: Resumo do Estado
- Nome completo do estado
- Região geográfica
- Cards mini: Receita, Pedidos, ROAS, Margem

#### Seção 2: Métricas de Eficiência de Ads (essenciais para ação)
| Métrica | Valor | Insight |
|---------|-------|---------|
| **CAC** | R$ 316 | Custo para adquirir 1 cliente novo |
| **CPA** | R$ 285 | Custo por cada pedido |
| **ROAS** | 4,89x | Retorno sobre investimento |
| **Margem** | 18,2% | Quanto sobra após invest. |
| **Taxa de Conversão** | 2,3% | Eficiência do tráfego |
| **Ticket Médio** | R$ 1.548 | Valor médio por pedido |

#### Seção 3: Comparativo vs. Média Nacional
- Barra visual mostrando se está acima/abaixo da média
- Indicadores: "12% acima da média" / "8% abaixo da média"

#### Seção 4: Evolução Temporal (opcional)
- Mini gráfico de linha: Revenue e ROAS nos últimos 30 dias

#### Seção 5: Recomendações de Ação
- Baseado nas métricas, sugerir ações como:
  - "CAC alto: considere otimizar segmentação"
  - "ROAS baixo: revise criativos e landing pages"
  - "Margem negativa: este estado pode estar consumindo mais do que gera"

### 5. Seção de Insights de IA (opcional, fase 2)

Cards de insights gerados por IA analisando padrões regionais, similar ao print de referência.

---

## Arquivos a Criar/Modificar

### Novos Arquivos

| Arquivo | Descrição |
|---------|-----------|
| `src/pages/app/RegionalAdsPage.tsx` | Página principal |
| `src/hooks/useRegionalAdsPerformance.ts` | Hook expandido com todas as métricas |
| `src/components/regional/RegionalSummaryCards.tsx` | KPIs no topo |
| `src/components/regional/RegionalPerformanceTable.tsx` | Tabela principal |
| `src/components/regional/RegionalStateSheet.tsx` | Modal/Sheet de detalhes |
| `src/components/regional/RegionalFilters.tsx` | Filtros de período e região |
| `src/components/regional/index.ts` | Barrel exports |

### Arquivos a Modificar

| Arquivo | Modificação |
|---------|-------------|
| `src/App.tsx` | Adicionar rota `/account/:accountId/regional-ads` |
| `src/components/layouts/AccountLayout.tsx` | Adicionar item no menu "Analisar": "Performance Regional" |
| `src/pages/app/CreativeRadarPage.tsx` | Remover `AdsMarginByStateCard` (agora tem página dedicada) |

---

## Mapeamento de Regiões Brasileiras

```typescript
const BRAZILIAN_REGIONS = {
  norte: ["AC", "AM", "AP", "PA", "RO", "RR", "TO"],
  nordeste: ["AL", "BA", "CE", "MA", "PB", "PE", "PI", "RN", "SE"],
  "centro-oeste": ["DF", "GO", "MT", "MS"],
  sudeste: ["ES", "MG", "RJ", "SP"],
  sul: ["PR", "RS", "SC"],
};
```

---

## Lógica para Identificar Novos Clientes

Para calcular **Novos Clientes** por estado, cruzar dados:

```typescript
// 1. Buscar todos os emails com first_order_date no período
const newCustomersInPeriod = await supabase
  .from("customer_rfv_summary")
  .select("customer_email, state, first_order_date")
  .eq("account_id", accountId)
  .gte("first_order_date", startDate)
  .lte("first_order_date", endDate);

// 2. Agrupar por estado para obter contagem de novos
const newCustomersByState = groupBy(newCustomersInPeriod, "state");
```

---

## Fluxo de Implementação

1. **Hook `useRegionalAdsPerformance`** - Expande o atual com métricas de CAC, CPA, novos clientes
2. **Componentes de UI** - Tabela, cards, filtros, sheet de detalhes
3. **Página principal** - Composição dos componentes
4. **Navegação** - Rota e item no menu
5. **Remover redundância** - Remover card do Creative Radar

---

## Seção Técnica: Estrutura de Tipos

```typescript
export interface RegionalPerformanceData {
  state: string;
  stateName: string; // Nome completo
  region: "norte" | "nordeste" | "centro-oeste" | "sudeste" | "sul";
  revenue: number;
  orders: number;
  estimatedSpend: number;
  roas: number;
  marginPct: number;
  marginValue: number;
  newCustomers: number;
  cac: number;
  cpa: number;
  avgTicket: number;
  sessions: number;
  conversionRate: number;
}

export interface RegionalPerformanceTotals {
  totalRevenue: number;
  totalOrders: number;
  totalSpend: number;
  avgRoas: number;
  avgMargin: number;
  totalNewCustomers: number;
  avgCac: number;
  avgCpa: number;
}
```

---

## Resultado Esperado

Uma página completa de análise regional que permite:

1. **Visão macro:** Entender rapidamente quais estados performam melhor
2. **Deep-dive:** Clicar em um estado e ver detalhes para tomada de decisão
3. **Ação:** Identificar onde otimizar investimento (CAC alto, margem baixa)
4. **Filtros:** Focar em regiões específicas ou períodos

O layout seguirá o padrão visual do print de referência, com tabela ordenável, cards de KPI no topo, e modal lateral para detalhes.
