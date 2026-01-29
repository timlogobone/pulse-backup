

# Plano: Correção dos Dados de Métricas na Aba Análises Gerais

## Diagnóstico Detalhado

### Problema Identificado

As métricas de receita e ticket médio na aba "Análises Gerais" estão mostrando valores incorretos comparados ao sistema de referência (Wbuy) e à página "Diário".

**Comparação de Valores (Período: 01/01/2026 - 24/01/2026):**

| Métrica | Sistema Referência | Banco de Dados | App (Atual) |
|---------|-------------------|----------------|-------------|
| Receita Captada | R$ 267.751,91 | R$ 268.926,10 | R$ 114.954,94 |
| Vendas Aprovadas | R$ 231.930,80 | R$ 233.796,07 | R$ 97.255,29 |
| Pedidos Captados | 2.483 | 2.477 | 2.477 |
| Pedidos Faturados | 2.150 | 2.146 | 2.146 |
| Ticket Médio Captado | R$ 107,83 | ~R$ 108,52 | R$ 46,41 |

### Causas Raiz Identificadas

1. **Timeout nas Queries de `ecommerce_orders`**: Múltiplas requests para a tabela `ecommerce_orders` estão retornando erro 500 (`statement timeout`) por causa do campo `raw_data` (JSONB de ~38MB).

2. **Inconsistência entre Fontes de Dados**: Apesar do código usar `kpi_daily` para receita, algumas queries paralelas estão falhando e retornando dados vazios/parciais.

3. **Problema de Período Desatualizado no Cache**: As requests de rede mostram período `2026-01-29` (dia atual) em vez do período selecionado `2026-01-24`, indicando possível problema de cache da query key ou de atualização da interface.

4. **Ticket Médio Calculado com Dados Parciais**: O ticket médio está sendo calculado como R$ 46,41 (114.954 / 2.477) em vez de R$ 108,52 (268.926 / 2.477), confirmando que o problema é especificamente nos campos de receita.

---

## Solução Proposta

### 1. Remover Dependência de `ecommerce_orders` para Métricas Principais

Modificar o hook `useOverviewMetrics` para **não buscar dados de `ecommerce_orders`** para calcular receitas principais. Os dados agregados de `kpi_daily` já são a fonte de verdade.

**Mudanças:**
- Remover queries à `ecommerce_orders` para receita/frete/desconto
- Manter apenas query leve para métricas que requerem `raw_data` (produtos, cupons)
- Adicionar fallback para quando queries de orders falham

### 2. Otimizar Query de Pedidos (Se Necessária)

Para métricas que requerem dados de `raw_data` (produtos por pedido, cupons):
- Limitar campos selecionados (remover `raw_data` quando não necessário)
- Adicionar paginação ou limitação
- Considerar usar `count` em vez de buscar registros completos

### 3. Garantir Sincronização de Período

Verificar que as datas do período customizado estão sendo passadas corretamente para as queries.

---

## Alterações Necessárias

### Arquivo: `src/hooks/useOverviewMetrics.ts`

**Mudanças principais:**

1. **Remover query de `ecommerce_orders` para período atual (linhas 147-165)**:
   - A receita já vem de `kpi_daily`
   - Manter apenas para contagem de frete grátis e métricas derivadas que requerem individual orders

2. **Simplificar cálculos de receita**:
   - Usar exclusivamente `sumKpi(currentKpi, "revenue_products_captured")` para Receita Captada
   - Usar exclusivamente `sumKpi(currentKpi, "revenue_products")` para Vendas Aprovadas

3. **Adicionar tratamento de erro robusto para queries de orders**:
   - Quando `ecommerce_orders` falhar (timeout), usar métricas parciais de `kpi_daily`
   - Mostrar métricas de produto/cupom como "N/A" quando dados não disponíveis

4. **Otimizar query de pedidos para métricas derivadas**:
   - Selecionar apenas campos essenciais: `shipping`, `is_paid`, `raw_data`
   - Adicionar limite de registros ou usar query separada mais leve

---

## Lógica de Prioridade de Dados

```text
┌─────────────────────────────────────────────────────────────────┐
│ MÉTRICAS PRINCIPAIS (sempre de kpi_daily - nunca falha)        │
├─────────────────────────────────────────────────────────────────┤
│ • Receita Captada = revenue_products_captured                   │
│ • Vendas Aprovadas = revenue_products                           │
│ • Lucro Ilíquido = revenue_products                             │
│ • Pedidos Captados = orders_captured                            │
│ • Pedidos Faturados = orders_paid                               │
│ • Sessões = sessions                                            │
│ • Investimentos = spend_facebook + spend_google + spend_tiktok  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ MÉTRICAS SECUNDÁRIAS (de ecommerce_orders quando disponível)   │
├─────────────────────────────────────────────────────────────────┤
│ • Pedidos Frete Grátis = contagem de shipping = 0               │
│ • Produtos por Pedido = raw_data.produtos count                 │
│ • Preço Médio Produto = raw_data.produtos valor                 │
│ • Pedidos com Cupom = raw_data.cupom count                      │
│                                                                 │
│ → Se timeout/erro: mostrar valor 0 ou N/A                       │
└─────────────────────────────────────────────────────────────────┘
```

---

## Resultado Esperado

| Métrica | Antes (Bugado) | Depois (Corrigido) |
|---------|----------------|---------------------|
| Receita Captada | R$ 114.954,94 | R$ 268.926,10 |
| Vendas Aprovadas | R$ 97.255,29 | R$ 233.796,07 |
| Ticket Médio Captado | R$ 46,41 | ~R$ 108,52 |
| Ticket Médio Faturado | R$ 45,32 | ~R$ 108,89 |
| ROAS Faturado | 1.27x | ~3.05x |

---

## Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `src/hooks/useOverviewMetrics.ts` | Remover dependência de ecommerce_orders para receita, adicionar tratamento de timeout, otimizar queries |

---

## Seção Técnica

### Problema de Timeout do Supabase

As queries que incluem o campo `raw_data` (JSONB com ~10KB por registro) estão causando timeout quando há muitos registros:
- 1.216 registros × ~10KB = ~12MB de dados
- Timeout padrão do Supabase: 8 segundos

### Erro Capturado nas Network Requests

```json
{
  "code": "57014",
  "message": "canceling statement due to statement timeout"
}
```

### Solução de Otimização de Query

Em vez de:
```typescript
.select("subtotal, total, shipping, discount, is_paid, raw_data")
```

Usar query otimizada:
```typescript
.select("shipping, is_paid")  // Para frete grátis
// Ou separar em query leve + query pesada
```

### Validação

Após implementação, validar que:
1. Receita Captada ≈ R$ 267-269k
2. Vendas Aprovadas ≈ R$ 231-234k
3. Ticket Médio ≈ R$ 107-109
4. Valores batem com a aba "Diário" e sistema Wbuy

