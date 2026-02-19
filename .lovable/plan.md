

## Plano de Correções: Validação Final Magazord (Upper)

Após análise detalhada comparando o print do dashboard Magazord com os dados em nossa plataforma, identifiquei **4 discrepâncias** que precisam ser corrigidas.

---

### Resumo das Discrepâncias

| Métrica | Magazord (Print) | Nossa Plataforma | Status |
|---------|-----------------|------------------|--------|
| Receita Captada | R\$17.832,00 | R\$17.832,00 | OK |
| Pedidos Capturados | 62 | 62 | OK |
| Pedidos Faturados | 48 | 50 | Corrigir |
| Pedidos com Cupom | 12 | 22-26 | Corrigir |
| Novos vs Recorrentes | ~38%/62% | Zerado/100% | Corrigir |
| Produtos (itens) | Dados visíveis | 146 no kpi_daily, _items no raw_data | OK |

---

### Correção 1: Pedidos Faturados (50 vs 48)

**Problema**: O status "Crédito e Cadastro Aprovados" está sendo contado como "faturado" (invoiced), mas no Magazord este status indica apenas aprovação de crédito, e nao faturamento/expedição. Resultado: 50 pedidos nosso vs 48 no Magazord.

**Solução**: Remover "credito e cadastro aprovados" e "credito" da lista `INVOICED_STATUSES` no sync-magazord. Esses statuses devem permanecer em `PAID_STATUSES` (pagamento aprovado), mas **nao** em `INVOICED_STATUSES` (faturado = NF emitida, em transporte, entregue).

**Arquivo**: `supabase/functions/sync-magazord/index.ts` (linhas 49-59)

---

### Correção 2: Pedidos com Cupom (22-26 vs 12)

**Problema**: A lógica atual conta qualquer pedido com `valorDesconto > 0` como "com cupom". O dashboard Magazord conta apenas pedidos que possuem um **código de cupom** real (ex: PRIMEIRA10, MARILIA10). Pedidos com desconto mas sem código de cupom nao sao contabilizados.

No print do Magazord: BARBARA10(1), GRUPO10(2), MARILIA10(4), PRIMEIRA10(2), REGI10(2), VOLTA10(1) = **12 pedidos**.
Nossos dados: 14 pedidos com `_cupomCodigo` preenchido (diferença de 2 pode ser por status nao faturado).

**Solução**: 
1. No `sync-magazord`: alterar a lógica de `orders_with_coupon` para contar apenas pedidos onde `_cupomCodigo` (do detail) ou `cupomCodigo`/`cuponCodigo` (do list) esteja preenchido, **ignorando** `valorDesconto > 0` sozinho.
2. No `orderDataExtractor.ts`: reverter a lógica de cupom -- `valorDesconto > 0` sem código de cupom = desconto (nao cupom). Apenas presença de código de cupom = cupom.
3. No campo `_hasCoupon` do raw_data: marcar `true` apenas quando houver código de cupom real.

**Arquivos**: 
- `supabase/functions/sync-magazord/index.ts` (linhas 270-276, 670, 680, 753-757)
- `src/lib/orderDataExtractor.ts` (lógica de `extractCouponInfo`)

---

### Correção 3: Novos vs Recorrentes (zerado para Magazord)

**Problema**: O hook `useCustomerTrend.ts` usa o campo `raw_data.primeira_compra` para classificar clientes novos vs recorrentes. Este campo é exclusivo da plataforma **Wbuy** e nao existe nos pedidos do Magazord. Resultado: **todos os pedidos Magazord sao classificados como "Recorrentes"**, zerando o gráfico de "Novos".

Ja existe um hook separado `useCustomerAnalysis.ts` que usa a abordagem correta baseada em `customer_rfv_summary.first_order_date`, mas o `useCustomerTrend.ts` (usado no gráfico de barras empilhadas) usa a lógica legada do Wbuy.

**Solução**: Refatorar o `useCustomerTrend.ts` para usar a mesma lógica de `useCustomerAnalysis.ts` -- buscar `first_order_date` da tabela `customer_rfv_summary` e classificar como "Novo" se a primeira compra caiu no mês em questão.

**Arquivo**: `src/hooks/useCustomerTrend.ts`

---

### Correção 4: Re-sincronização necessária

Após aplicar as correções 1 e 2, será necessário disparar uma nova sincronização completa da Upper para recalcular os KPIs diários (`orders_with_coupon`, `orders_invoiced`) com a lógica corrigida.

Também será necessário clicar no botão "Atualizar" na página de Clientes para recalcular o `customer_rfv_summary` antes que o gráfico de Novos vs Recorrentes funcione corretamente.

---

### Detalhes Técnicos

**sync-magazord/index.ts - INVOICED_STATUSES (Correção 1)**:
Remover `credito e cadastro aprovados` e `credito` de `INVOICED_STATUSES` (manter em `PAID_STATUSES`).

**sync-magazord/index.ts - Coupon Logic (Correção 2)**:
```text
// ANTES (incorreto):
hasCoupon = !!cupomCode || Number(valorDesconto || 0) > 0;
orderHasCoupon = detail?.hasCoupon || Number(order.valorDesconto || 0) > 0;

// DEPOIS (correto):
hasCoupon = !!cupomCode;  // Apenas com código real
orderHasCoupon = !!(detail?.couponCode);  // Apenas com código real
```

**orderDataExtractor.ts - extractCouponInfo (Correção 2)**:
Remover a regra `valorDesconto > 0` como indicador de cupom. Manter apenas detecção por código de cupom explícito.

**useCustomerTrend.ts (Correção 3)**:
Substituir a lógica `raw_data.primeira_compra` por consulta ao `customer_rfv_summary.first_order_date`, classificando como "Novo" apenas se `first_order_date` cair dentro do mês sendo analisado.

