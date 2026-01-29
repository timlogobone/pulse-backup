
# Plano: Corrigir Exibição de Dados Históricos Importados na Visão Geral

## Diagnóstico do Problema

### Causa Raiz Identificada

A página "Visão Geral" exibe R$ 0,00 para métricas de receita em períodos históricos (ex: Dezembro 2025) porque os hooks de análise consultam a tabela `ecommerce_orders`, que está vazia para dados importados via CSV.

**Fluxo de dados atual:**
```text
+-------------------+     +--------------------+     +------------------+
| Importação CSV    | --> | kpi_daily          | --> | Página Diário    |
| (dados históricos)|     | (revenue, orders,  |     | (dados aparecem) |
+-------------------+     | etc.)              |     +------------------+
                          +--------------------+

+-------------------+     +--------------------+     +------------------+
| Sync Wbuy/APIs    | --> | ecommerce_orders   | --> | Visão Geral      |
| (dados atuais)    |     | (pedidos           |     | (dados aparecem) |
+-------------------+     | individuais)       |     +------------------+
```

**Problema:** Quando o usuário importa dados históricos via CSV:
- Os dados são salvos na tabela `kpi_daily`
- A tabela `ecommerce_orders` permanece vazia para esse período
- O hook `useOverviewMetrics` calcula receita a partir de `ecommerce_orders` (vazia)
- Resultado: R$ 0,00 para Receita Captada, Vendas Aprovadas, etc.

**Evidência no banco de dados:**
- `kpi_daily` para Dezembro 2025 (Letty): 31 dias com dados completos
- `ecommerce_orders` para Dezembro 2025 (Letty): 0 registros

---

## Solução Proposta

Implementar um sistema de **fallback** nos hooks de Overview que detecta quando `ecommerce_orders` está vazio e utiliza os dados agregados de `kpi_daily` como fonte alternativa.

### Lógica de Fallback

```text
┌─────────────────────────────────────────────────┐
│ Buscar dados de ecommerce_orders                │
└───────────────────────┬─────────────────────────┘
                        │
        ┌───────────────┴───────────────┐
        │ ecommerce_orders tem dados?   │
        └───────────────┬───────────────┘
                ┌───────┴───────┐
               Sim             Não
                │               │
    ┌───────────┴─────┐ ┌──────┴──────────────┐
    │ Usar dados de   │ │ Usar fallback de    │
    │ ecommerce_orders│ │ kpi_daily agregado  │
    └─────────────────┘ └─────────────────────┘
```

---

## Alterações Necessárias

### 1. Atualizar `useOverviewMetrics.ts`

**Objetivo:** Adicionar fallback para usar `kpi_daily` quando `ecommerce_orders` está vazio.

**Mudanças principais:**

1. Detectar se `currentOrders` está vazio
2. Se vazio, usar campos de `kpi_daily`:
   - `revenue_products_captured` → Receita Captada
   - `revenue_products` → Vendas Aprovadas (faturadas)
   - `orders_captured` → Pedidos Captados
   - `orders_paid` → Pedidos Faturados

**Código atual (linhas 192-198):**
```typescript
// FIXED: Calculate revenue from orders using TOTAL (full order value) instead of kpi_daily
// Receita Captada = sum of TOTAL from ALL orders
const cRevenueCaptured = cOrdersAll.reduce((sum, o) => sum + (o.total || 0), 0);
// Vendas Aprovadas = sum of TOTAL from PAID orders only
const cRevenueApproved = cOrdersPaidArr.reduce((sum, o) => sum + (o.total || 0), 0);
```

**Código proposto:**
```typescript
// Check if ecommerce_orders has data for this period
const hasOrdersData = cOrdersAll.length > 0;

// Receita Captada - fallback to kpi_daily if no orders
const cRevenueCaptured = hasOrdersData
  ? cOrdersAll.reduce((sum, o) => sum + (o.total || 0), 0)
  : sumKpi(currentKpi, "revenue_products_captured") || sumKpi(currentKpi, "revenue_captured");

// Vendas Aprovadas - fallback to kpi_daily if no orders
const cRevenueApproved = hasOrdersData
  ? cOrdersPaidArr.reduce((sum, o) => sum + (o.total || 0), 0)
  : sumKpi(currentKpi, "revenue_products") || sumKpi(currentKpi, "revenue");

// Lucro Ilíquido - fallback to revenue_products
const cSubtotalPaid = hasOrdersData
  ? cOrdersPaidArr.reduce((sum, o) => sum + (o.subtotal || 0), 0)
  : sumKpi(currentKpi, "revenue_products");
```

Aplicar a mesma lógica para o período de comparação:
```typescript
const hasCompOrdersData = pOrdersAll.length > 0;

const pRevenueCaptured = hasCompOrdersData
  ? pOrdersAll.reduce((sum, o) => sum + (o.total || 0), 0)
  : sumKpi(prevKpi, "revenue_products_captured") || sumKpi(prevKpi, "revenue_captured");

// ... etc.
```

### 2. Atualizar campos de produtos (fallback limitado)

Para métricas que requerem `raw_data` (como contagem de produtos, cupons), o fallback será apenas para métricas de receita. As métricas detalhadas (produtos por pedido, preço médio produto, pedidos com cupom) serão mostradas como 0 quando não houver dados de `ecommerce_orders`, pois não é possível derivá-las de `kpi_daily`.

**Código proposto para produtos:**
```typescript
// Count products - only available from ecommerce_orders
let cTotalProducts = 0;
let cProductValueSum = 0;
let cOrdersWithCoupon = 0;

// Only process if we have actual order records
if (hasOrdersData) {
  cOrdersPaidArr.forEach(order => {
    // ... existing logic
  });
}
```

---

## Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `src/hooks/useOverviewMetrics.ts` | Adicionar fallback de `kpi_daily` para receitas |

---

## Métricas Afetadas

| Métrica | Origem Primária | Fallback |
|---------|-----------------|----------|
| Receita Captada | `ecommerce_orders.total` (todas) | `kpi_daily.revenue_products_captured` |
| Vendas Aprovadas | `ecommerce_orders.total` (is_paid) | `kpi_daily.revenue_products` |
| Lucro Ilíquido | `ecommerce_orders.subtotal` (is_paid) | `kpi_daily.revenue_products` |
| Ticket Médio Captado | Calculado de orders | `revenue_captured / orders_captured` |
| Ticket Médio Aprovado | Calculado de orders | `revenue_products / orders_paid` |
| Pedidos Captados | `kpi_daily.orders_captured` | Já usa `kpi_daily` |
| Pedidos Faturados | `kpi_daily.orders_paid` | Já usa `kpi_daily` |
| Produtos por Pedido | `ecommerce_orders.raw_data` | N/A (mostra 0) |
| Preço Médio Produto | `ecommerce_orders.raw_data` | N/A (mostra 0) |
| Pedidos com Cupom | `ecommerce_orders.raw_data` | N/A (mostra 0) |

---

## Resultado Esperado

| Cenário | Antes | Depois |
|---------|-------|--------|
| Dezembro 2025 (histórico importado) - Receita Captada | R$ 0,00 | R$ XXX.XXX,XX (valor real) |
| Dezembro 2025 - Vendas Aprovadas | R$ 0,00 | R$ XXX.XXX,XX (valor real) |
| Janeiro 2026 (dados sincronizados) | Funciona normalmente | Continua funcionando |
| Métricas que requerem raw_data | N/A | Mostra 0 para períodos sem orders |

---

## Seção Técnica

### Campos do `kpi_daily` disponíveis para fallback

Com base na query ao banco:
```json
{
  "date": "2025-12-01",
  "revenue": 12178.96,
  "orders_paid": 104,
  "orders_captured": 136,
  "revenue_products": 12178.96,
  "revenue_products_captured": 15720.91
}
```

- `revenue_products_captured`: Valor total de todos os pedidos captados (equivalente a Receita Captada)
- `revenue_products`: Valor total dos pedidos pagos/faturados (equivalente a Vendas Aprovadas)
- `orders_captured`: Contagem de pedidos captados
- `orders_paid`: Contagem de pedidos faturados

### Validação da Implementação

A implementação deve garantir que:
1. Dados sincronizados (com `ecommerce_orders`) continuem funcionando normalmente
2. Dados históricos importados (apenas `kpi_daily`) exibam receitas corretamente
3. A experiência do usuário seja transparente (sem mensagens de erro)
