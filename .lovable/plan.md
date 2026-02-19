

## Validacao Final Bagy (Ambro) - Fev 01 a 18

### Comparativo de Metricas

| Metrica | Bagy (Print) | Nossa Plataforma | Status |
|---------|-------------|------------------|--------|
| Receita Captada | R$ 64.676,11 | R$ 64.676,11 | OK |
| Receita Faturada | R$ 61.835,16 | R$ 61.835,16 | OK |
| Receita Aprovada | R$ 58.819,07 | R$ 58.819,07 | OK |
| Pedidos Captados | 363 | 363 | OK |
| Pedidos Faturados | 342 | 342 | OK |
| Ticket Captado | R$ 178,17 | R$ 178,17 | OK |
| Ticket Faturado | R$ 180,80 | R$ 180,80 | OK |
| Sessoes | 20.184 | 20.184 | OK |
| Frete Gratis | 188 | 188 | OK |
| Cupons | 179 | 182 | Pequena diferenca (3 pedidos) |
| Clientes Novos | 30 | 199 | Corrigir |
| Clientes Recorrentes | 149 | 95 | Corrigir |

**Receita, pedidos, tickets, sessoes e frete gratis estao todos batendo perfeitamente.**

---

### Problema 1: Cupons (182 vs 179) - Impacto Pequeno

A diferenca de 3 pedidos provavelmente se deve a uma questao de timing/status na fronteira do periodo. A logica de deteccao de cupom no `sync-bagy` esta correta (usa `d.type === "coupon"`).

Porem, no frontend (`useProductAnalysis.ts` linha 109), a extracao de cupom usa `d.type === "coupon" || d.code`, o que pode eventualmente contar descontos automaticos como cupom se tiverem um campo `code`. Vou alinhar essa logica para usar apenas `d.type === "coupon"`, igual ao sync.

**Arquivo**: `src/hooks/useProductAnalysis.ts` (linha 109)

---

### Problema 2: Novos vs Recorrentes (199 vs 30) - Impacto Grande

**Causa Raiz**: A funcao de calculo RFV usa `MIN(order_date)` como `first_order_date`. Como nosso historico comeca em 01/01/2025, clientes que compraram antes dessa data aparecem como "novos" porque sua primeira compra no nosso banco e de 2025.

A API da Bagy ja fornece `customer.created_at` em cada pedido (a data de cadastro do cliente na loja). Verifiquei que **9.666 de 9.688 clientes** tem `customer.created_at` anterior ao `first_order_date` que temos no banco. Isso confirma que a grande maioria sao clientes antigos classificados incorretamente como novos.

**Solucao**: Alterar a funcao SQL `refresh_customer_rfv_summary` para usar o MENOR valor entre `MIN(order_date)` e `MIN(customer.created_at)` do raw_data. Assim, mesmo sem o historico completo de pedidos, o sistema sabe quando o cliente foi criado na loja.

De:
```text
MIN(eo.order_date) as first_order_date,
```

Para:
```text
LEAST(
  MIN(eo.order_date),
  MIN((eo.raw_data->'customer'->>'created_at')::timestamp with time zone)
) as first_order_date,
```

**Arquivo**: Migration SQL para recriar a funcao `refresh_customer_rfv_summary`

---

### Acao Pos-Correcao

Apos aplicar as correcoes, sera necessario clicar no botao **"Atualizar"** na pagina de **Clientes** para recalcular o RFV com a nova logica. Os graficos de Novos vs Recorrentes serao corrigidos automaticamente apos o recalculo.

---

### Detalhes Tecnicos

**useProductAnalysis.ts - Coupon extraction (linha 109)**:
```text
// ANTES:
const bagyCoupon = ... bagyDiscounts.find((d: any) => d.type === "coupon" || d.code) ...

// DEPOIS:
const bagyCoupon = ... bagyDiscounts.find((d: any) => d.type === "coupon") ...
```

**refresh_customer_rfv_summary - first_order_date (linha 56)**:
Usar `LEAST(MIN(order_date), MIN(customer.created_at))` para que a data de cadastro do cliente (fornecida pela API Bagy) seja considerada como proxy de primeira compra quando anterior ao historico de pedidos sincronizados.

