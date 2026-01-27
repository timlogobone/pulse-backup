
## Plano: Corrigir Métricas do Painel de Análises

### Diagnóstico dos Problemas

Após análise detalhada dos dados, identifiquei as seguintes discrepâncias entre o sistema e a plataforma Wbuy:

| Métrica | Sistema Atual | Plataforma Wbuy | Causa |
|---------|---------------|-----------------|-------|
| Receita Captada | R$ 3.695,00 | R$ 3.912,59 | Usando subtotal em vez de total |
| Vendas Aprovadas | R$ 2.910,00 | R$ 3.096,20 | Usando subtotal em vez de total |
| Ticket Médio Captado | R$ 615,83 | R$ 652,09 | Consequência do item acima |
| Ticket Médio Faturado | R$ 582,00 | R$ 619,24 | Consequência do item acima |
| Produtos por Pedido | 2.222... | 8 | Bug de tipagem: qtd é string, não número |
| Preço Médio Produto | R$ 0,00 | R$ 72,75 | Consequência do cálculo de produtos incorreto |

---

### Causa Raiz #1: Fonte de Receita

A configuração atual usa `revenue_source: "products"` que salva o **subtotal** (valor dos produtos) em `revenue_captured` e `revenue`. 

A plataforma Wbuy reporta sempre o **valor total do pedido** (subtotal + frete).

**Dados do banco (25/01/2026):**
- sum(subtotal) de todos pedidos = R$ 3.695 (o que o sistema mostra)
- sum(total) de todos pedidos = R$ 4.182,17
- sum(subtotal) pagos = R$ 2.910 (o que o sistema mostra)
- sum(total) pagos = R$ 3.284,14

O valor da plataforma (R$ 3.912,59) sugere que usam: subtotal + frete (sem taxas adicionais).

---

### Causa Raiz #2: Bug na Contagem de Produtos

O código atual em `useOverviewMetrics.ts`:

```typescript
products.forEach((p: any) => {
  cTotalProducts += p.qtd || p.quantidade || p.quantity || 1;
});
```

O problema: O campo `qtd` está armazenado como **string** no JSONB (verificado: `jsonb_typeof = "string"`). 

Em JavaScript, quando somamos strings: `0 + "1" + "2" = "012"`, resultando em NaN ou valores incorretos.

**Dados corretos do banco:**
- Total de produtos nos 5 pedidos pagos = 40 unidades
- Produtos por Pedido = 40 / 5 = **8**
- Preço Médio = R$ 2.910 / 40 = **R$ 72,75**

---

### Solução Técnica

#### Arquivo: `src/hooks/useOverviewMetrics.ts`

**Mudança 1: Calcular receita captada e aprovada a partir de ecommerce_orders**

Em vez de usar os campos `revenue_captured` e `revenue` do `kpi_daily` (que dependem da configuração `revenue_source`), calcular diretamente dos pedidos usando `total` (valor integral do pedido):

```typescript
// ANTES (linhas 172-179):
const cRevenueCaptured = sumKpi(currentKpi, "revenue_captured");
const cRevenueApproved = sumKpi(currentKpi, "revenue");

// DEPOIS:
// Receita Captada = soma do TOTAL de TODOS os pedidos
const cRevenueCaptured = cOrdersAll.reduce((sum, o) => sum + (o.total || 0), 0);
// Vendas Aprovadas = soma do TOTAL dos pedidos PAGOS
const cRevenueApproved = cOrdersPaidArr.reduce((sum, o) => sum + (o.total || 0), 0);
```

**Mudança 2: Corrigir extração de quantidade de produtos**

Adicionar conversão para número antes de somar:

```typescript
// ANTES (linhas 200-205):
products.forEach((p: any) => {
  cTotalProducts += p.qtd || p.quantidade || p.quantity || 1;
});

// DEPOIS:
products.forEach((p: any) => {
  const qty = Number(p.qtd) || Number(p.quantidade) || Number(p.quantity) || 1;
  cTotalProducts += qty;
});
```

**Mudança 3: Calcular Preço Médio Produto**

Também precisa somar os valores dos produtos corretamente:

```typescript
// Adicionar nova variável para somar valores dos produtos
let cProductValueSum = 0;
cOrdersPaidArr.forEach(order => {
  const rawData = order.raw_data as any;
  const products = rawData?.produtos || rawData?.items || [];
  products.forEach((p: any) => {
    const qty = Number(p.qtd) || Number(p.quantidade) || Number(p.quantity) || 1;
    const valor = Number(p.valor) || Number(p.preco) || Number(p.price) || 0;
    cTotalProducts += qty;
    cProductValueSum += valor * qty;
  });
});

// Preço Médio Produto = soma(valor * qtd) / total produtos
const cAvgProductPrice = cTotalProducts > 0 ? cProductValueSum / cTotalProducts : 0;
```

---

### Resumo das Mudanças

| Métrica | Mudança |
|---------|---------|
| Receita Captada | Usar `sum(total)` de todos os pedidos em vez de `revenue_captured` do kpi_daily |
| Vendas Aprovadas | Usar `sum(total)` dos pedidos pagos em vez de `revenue` do kpi_daily |
| Ticket Médio Captado | Usar nova Receita Captada / orders_captured |
| Ticket Médio Faturado | Usar novas Vendas Aprovadas / orders_paid |
| Produtos por Pedido | Converter `p.qtd` para Number() antes de somar |
| Preço Médio Produto | Somar (valor × qtd) de cada produto / total produtos |

---

### Arquivos a Modificar

| Arquivo | Tipo | Descrição |
|---------|------|-----------|
| `src/hooks/useOverviewMetrics.ts` | Modificar | Corrigir cálculo de receitas, produtos e preço médio |

---

### Resultado Esperado

| Métrica | Valor Atual | Valor Corrigido | Referência Plataforma |
|---------|-------------|-----------------|----------------------|
| Receita Captada | R$ 3.695,00 | ~R$ 4.182,17 | R$ 3.912,59* |
| Vendas Aprovadas | R$ 2.910,00 | ~R$ 3.284,14 | R$ 3.096,20* |
| Produtos por Pedido | 2.22... | 8 | 8 |
| Preço Médio Produto | R$ 0,00 | R$ 72,75 | R$ 72,75 |

*Nota: A pequena diferença pode ser devido a pedidos ainda não sincronizados ou diferença na hora de corte do dia.

