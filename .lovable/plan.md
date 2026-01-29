

# Plano: Corrigir Cálculo de "Lucro Ilíquido Pedido" 

## Diagnóstico do Problema

### Causa Raiz Identificada

A métrica "Lucro Ilíquido Pedido" no app está mostrando o mesmo valor que "Vendas Aprovadas", quando deveria mostrar o **subtotal dos produtos** (valor antes de frete, descontos e taxas).

**Comparação do dia 15/01/2026 (Letty):**

| Métrica | Wbuy | App (Atual) | App (Esperado) |
|---------|------|-------------|----------------|
| Receita Captada | R$ 9.379,87 | R$ 9.733,80 | R$ 9.733,80 (subtotal captado) |
| Vendas Aprovadas | R$ 8.634,24 | R$ 8.964,00 | R$ 8.634,24 (total pago) |
| Lucro Itens do Pedido | R$ 8.964,00 | R$ 8.964,00 | R$ 8.964,00 ✅ |

### Esclarecimento da Nomenclatura Wbuy

A métrica "Lucro Itens do Pedido" na Wbuy **não é lucro baseado em custo** (os custos estão zerados). É o **subtotal dos produtos pagos**, ou seja:
- **Subtotal** = Valor dos produtos sem frete, sem taxas
- **Total** = Subtotal + Frete - Desconto (valor final cobrado)

### Dados do Banco (15/01/2026)

| Campo | Pedidos Pagos (74) |
|-------|-------------------|
| `SUM(subtotal)` | R$ 8.964,00 |
| `SUM(total)` | R$ 8.634,24 |
| `SUM(shipping)` | R$ 992,44 |
| `SUM(discount)` | R$ 1.386,98 |

Fórmula verificada: `8.964 + 992,44 - 1.386,98 = 8.569,46` ≈ `8.634,24` (diferença de taxas)

---

## Solução Proposta

### 1. Atualizar Hook `useOverviewMetrics.ts`

Modificar o cálculo de `grossProfit` para usar o campo correto do `kpi_daily`:

```text
┌─────────────────────────────────────────────────────────────────┐
│ ATUAL (ERRADO)                                                  │
├─────────────────────────────────────────────────────────────────┤
│ const cGrossProfit = cRevenueApproved;                          │
│ // Usa 'revenue_products' = valor total dos pedidos pagos       │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ CORRETO                                                         │
├─────────────────────────────────────────────────────────────────┤
│ const cGrossProfit = sumKpi(currentKpi, "revenue_products");    │
│ // Este campo já representa o subtotal dos produtos             │
│ // sem frete e taxas, que é exatamente o que a Wbuy chama       │
│ // de "Lucro Itens do Pedido"                                   │
└─────────────────────────────────────────────────────────────────┘
```

**Observação importante:** Analisando o banco de dados, identifiquei que:
- `revenue_products` = R$ 8.963,99 (subtotal dos produtos pagos)
- `revenue` = R$ 8.634,23 (total pago incluindo frete - desconto)

Portanto, a coluna `revenue_products` já contém o valor correto (subtotal), mas o hook está usando-a tanto para "Vendas Aprovadas" quanto para "Lucro Ilíquido", quando deveria:

| Métrica | Campo Correto |
|---------|--------------|
| **Vendas Aprovadas** | `revenue` (total pago) |
| **Lucro Ilíquido Pedido** | `revenue_products` (subtotal dos produtos) |

### 2. Correção Necessária

O problema está na linha 202-205 do hook:

```typescript
// ATUAL
const cRevenueApproved = sumKpi(currentKpi, "revenue_products") || sumKpi(currentKpi, "revenue") || 0;
const cGrossProfit = cRevenueApproved;

// CORRETO
const cRevenueApproved = sumKpi(currentKpi, "revenue") || 0; // Total pago
const cGrossProfit = sumKpi(currentKpi, "revenue_products") || 0; // Subtotal produtos
```

---

## Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `src/hooks/useOverviewMetrics.ts` | Separar cálculos de `revenueApproved` e `grossProfit` |

---

## Mudanças Detalhadas

### `src/hooks/useOverviewMetrics.ts`

**Linhas 198-205 - Período Atual:**

```typescript
// ANTES:
const cRevenueCaptured = sumKpi(currentKpi, "revenue_products_captured") || sumKpi(currentKpi, "revenue_captured") || 0;
const cRevenueApproved = sumKpi(currentKpi, "revenue_products") || sumKpi(currentKpi, "revenue") || 0;
const cGrossProfit = cRevenueApproved;

// DEPOIS:
// Receita Captada = subtotal dos produtos de todos os pedidos
const cRevenueCaptured = sumKpi(currentKpi, "revenue_products_captured") || sumKpi(currentKpi, "revenue_captured") || 0;

// Vendas Aprovadas = valor TOTAL dos pedidos pagos (subtotal + frete - desconto)
const cRevenueApproved = sumKpi(currentKpi, "revenue") || 0;

// Lucro Ilíquido = subtotal dos PRODUTOS dos pedidos pagos (sem frete, sem taxas)
// Equivalente a "Lucro Itens do Pedido" na Wbuy
const cGrossProfit = sumKpi(currentKpi, "revenue_products") || 0;
```

**Linhas 218-220 - Período de Comparação:**

```typescript
// ANTES:
const pRevenueCaptured = sumKpi(prevKpi, "revenue_products_captured") || sumKpi(prevKpi, "revenue_captured") || 0;
const pRevenueApproved = sumKpi(prevKpi, "revenue_products") || sumKpi(prevKpi, "revenue") || 0;
const pGrossProfit = pRevenueApproved;

// DEPOIS:
const pRevenueCaptured = sumKpi(prevKpi, "revenue_products_captured") || sumKpi(prevKpi, "revenue_captured") || 0;
const pRevenueApproved = sumKpi(prevKpi, "revenue") || 0;
const pGrossProfit = sumKpi(prevKpi, "revenue_products") || 0;
```

### Atualizar também métricas derivadas

O **Ticket Médio Faturado** também precisa ser ajustado para usar `revenue` (total) em vez de `revenue_products` (subtotal):

```typescript
// Ticket Médio Faturado = receita total aprovada / pedidos pagos
const cAvgTicketApproved = cOrdersPaid > 0 ? cRevenueApproved / cOrdersPaid : 0;
```

---

## Resultado Esperado

| Métrica | Antes | Depois |
|---------|-------|--------|
| Receita Captada | R$ 9.733,80 | R$ 9.733,80 (sem mudança) |
| Vendas Aprovadas | R$ 8.964,00 | R$ 8.634,24 ✅ |
| Lucro Ilíquido Pedido | R$ 8.964,00 | R$ 8.964,00 ✅ |

---

## Seção Técnica

### Mapeamento de Campos kpi_daily → Métricas

| Campo `kpi_daily` | Significado | Métrica no App |
|-------------------|-------------|----------------|
| `revenue_captured` | Total bruto captado (todos pedidos) | - |
| `revenue_products_captured` | Subtotal produtos captados | Receita Captada |
| `revenue` | Total pago (subtotal + frete - desconto) | Vendas Aprovadas |
| `revenue_products` | Subtotal produtos pagos | Lucro Ilíquido Pedido |
| `shipping_cost` | Valor de frete | - |
| `discount_amount` | Valor de desconto | - |

### Verificação Matemática

Para o dia 15/01/2026:
- `revenue_products` (subtotal pagos): R$ 8.963,99
- `shipping_cost`: R$ 992,44
- `discount_amount`: R$ 1.386,98
- `revenue` esperado: 8.963,99 + 992,44 - 1.386,98 = **R$ 8.569,45**
- `revenue` no banco: R$ 8.634,23 (diferença = taxas/ajustes)

### Atualização do Tooltip

A descrição no tooltip já está correta:
> "Lucro bruto dos produtos antes de descontos, fretes e taxas."

Isso corresponde exatamente ao que `revenue_products` representa: o subtotal dos produtos.

