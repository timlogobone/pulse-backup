
# Correção: Produtos por Pedido e Distribuição de Pedidos por Cliente

## Problema 1: "Produtos por Pedido" e "Preço Médio Produto" mostram 0

### Causa Raiz

No arquivo `src/hooks/useOverviewMetrics.ts` (linhas 288-295), os valores estão **hardcoded como 0**:

```typescript
// Note: These metrics are set to 0 since fetching raw_data causes timeouts
// In a future optimization, we could fetch these via a separate Edge Function
const cProductsPerOrder = 0;
const pProductsPerOrder = 0;
const cAvgProductPrice = 0;
const pAvgProductPrice = 0;
const cOrdersWithCoupon = 0;
const pOrdersWithCoupon = 0;
```

Os dados EXISTEM na tabela `ecommerce_orders.raw_data.produtos` (cada produto tem campo `qtd`), mas não estão sendo lidos porque a consulta causava timeouts no Supabase.

### Solução

Pré-agregar a contagem de produtos durante a sincronização Wbuy e armazenar em `kpi_daily`:

1. **Criar novas colunas em `kpi_daily`**: `products_count`, `products_revenue`
2. **Atualizar `sync-wbuy`**: Contar produtos durante agregação
3. **Atualizar `useOverviewMetrics`**: Ler de `kpi_daily` ao invés de 0

---

## Problema 2: Distribuição de Receita precisa mostrar também distribuição de PEDIDOS

### Situação Atual

O hook `useCustomerAnalysis.ts` já calcula:
- `newCustomers.orders` = 12 (quantidade de pedidos de clientes novos)
- `returningCustomers.orders` = 18 (quantidade de pedidos recorrentes)
- `newCustomersPct` = 42.7% (baseado em RECEITA)
- `returningCustomersPct` = 57.3% (baseado em RECEITA)

### Solução

Adicionar novas métricas de porcentagem baseadas em PEDIDOS:
- `newOrdersPct` = (pedidos novos / total pedidos) × 100
- `returningOrdersPct` = (pedidos recorrentes / total pedidos) × 100

E atualizar o componente para mostrar ambas as distribuições.

---

## Arquivos a Modificar

| Arquivo | Mudança |
|---------|---------|
| `supabase/functions/sync-wbuy/index.ts` | Agregar `products_count` e `products_revenue` por dia |
| `src/hooks/useOverviewMetrics.ts` | Ler `products_count` de `kpi_daily` e calcular métricas |
| `src/hooks/useCustomerAnalysis.ts` | Adicionar `newOrdersPct` e `returningOrdersPct` |
| `src/components/overview/CustomerAnalysisSection.tsx` | Adicionar segundo gráfico ou tabs para distribuição de pedidos |

---

## Implementação Detalhada

### Parte 1: Migração do Banco de Dados

Adicionar colunas em `kpi_daily`:

```sql
ALTER TABLE public.kpi_daily 
ADD COLUMN IF NOT EXISTS products_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS orders_with_coupon INTEGER DEFAULT 0;
```

### Parte 2: Atualizar sync-wbuy

Na função `aggregateOrdersByDate`, adicionar contagem de produtos:

```typescript
interface DailyAggregation {
  // ... campos existentes ...
  products_count: number;        // NOVO: total de produtos vendidos
  orders_with_coupon: number;    // NOVO: pedidos com cupom
}

// No loop de agregação:
const produtos = order.produtos || [];
const productsInOrder = produtos.reduce((sum, p) => 
  sum + (Number(p.qtd) || Number(p.quantidade) || 1), 0);
agg.products_count += productsInOrder;

// Verificar cupom
if (order.cupom?.cupom || order.cupom?.codigo) {
  agg.orders_with_coupon++;
}
```

### Parte 3: Atualizar useOverviewMetrics

Substituir os valores hardcoded por cálculos reais:

```typescript
// Ler products_count de kpi_daily
const cProductsCount = sumKpi(currentKpi, "products_count");
const pProductsCount = sumKpi(prevKpi, "products_count");

// Calcular métricas
const cProductsPerOrder = cOrdersPaid > 0 ? cProductsCount / cOrdersPaid : 0;
const pProductsPerOrder = pOrdersPaid > 0 ? pProductsCount / pOrdersPaid : 0;

const cAvgProductPrice = cProductsCount > 0 ? cGrossProfit / cProductsCount : 0;
const pAvgProductPrice = pProductsCount > 0 ? pGrossProfit / pProductsCount : 0;

// Cupom
const cOrdersWithCoupon = sumKpi(currentKpi, "orders_with_coupon");
const pOrdersWithCoupon = sumKpi(prevKpi, "orders_with_coupon");
```

### Parte 4: Atualizar useCustomerAnalysis

Adicionar percentuais baseados em quantidade de pedidos:

```typescript
export interface CustomerAnalysisData {
  // ... campos existentes ...
  newOrdersPct: number;        // NOVO: % de pedidos de clientes novos
  returningOrdersPct: number;  // NOVO: % de pedidos recorrentes
}

// No final da função:
const totalOrders = newCustomers.orders + returningCustomers.orders;
const newOrdersPct = totalOrders > 0 ? (newCustomers.orders / totalOrders) * 100 : 0;
const returningOrdersPct = totalOrders > 0 ? (returningCustomers.orders / totalOrders) * 100 : 0;
```

### Parte 5: Atualizar CustomerAnalysisSection UI

Transformar o card de "Distribuição de Receita" em um card com duas visualizações:

```
┌─────────────────────────────────────────────────────────┐
│  Distribuição de Receita                                │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  [🍩 Gráfico Donut]        ● Novos                      │
│                              42.7% - R$ 12.998,73       │
│                            ● Recorrentes                │
│                              57.3% - R$ 17.408,62       │
│                                                         │
│  ─────────────────────────────────────────────────────  │
│                                                         │
│  Distribuição de Pedidos                                │
│  ┌────────────────────────────────────────────────────┐ │
│  │ ████████████░░░░░░░░░░░░░░░░░░░░░ 40%  12 novos    │ │
│  │ ██████████████████████░░░░░░░░░░░ 60%  18 recorr.  │ │
│  └────────────────────────────────────────────────────┘ │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

O card manterá o gráfico de pizza para receita e adicionará uma barra horizontal para distribuição de pedidos, fornecendo ambas as visualizações de forma compacta.

---

## Fluxo de Dados Após Correção

```
1. sync-wbuy processa pedidos da Wbuy
           ↓
2. Para cada pedido, conta produtos em raw_data.produtos
           ↓
3. Agrega por dia e salva em kpi_daily:
   - products_count (soma de todos qtd)
   - orders_with_coupon
           ↓
4. useOverviewMetrics lê de kpi_daily:
   - productsPerOrder = products_count / orders_paid
   - avgProductPrice = revenue_products / products_count
           ↓
5. UI exibe valores reais nos cards
```

---

## Nota sobre Re-sincronização

Após implementar as mudanças no `sync-wbuy`, será necessário **re-sincronizar os dados** para popular as novas colunas. O usuário pode:

1. Ir em Integrações → Wbuy → "Sincronizar Agora"
2. Ou aguardar a próxima sincronização automática

Os dados históricos só terão as novas métricas após a re-sincronização.

---

## Resumo das Mudanças

| Mudança | Impacto |
|---------|---------|
| Nova coluna `products_count` em `kpi_daily` | Permite calcular produtos/pedido sem timeout |
| Nova coluna `orders_with_coupon` em `kpi_daily` | Permite contar cupons sem ler raw_data |
| `useOverviewMetrics` lê de kpi_daily | Cards mostram valores reais |
| `useCustomerAnalysis` retorna `newOrdersPct` | Permite exibir distribuição de pedidos |
| `CustomerAnalysisSection` mostra barra horizontal | UI completa com receita E pedidos |
