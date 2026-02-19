

# Auditoria Magazord + Correcao Google Ads (Upper)

## Problemas Identificados

### 1. Status "Credito e Cadastro Aprovados" nao e reconhecido como pago
O sync-magazord possui dois conjuntos de status (`PAID_STATUSES` e `INVOICED_STATUSES`) que determinam quais pedidos sao contabilizados como pagos/faturados. O status **"credito e cadastro aprovados"** nao consta em nenhum dos dois conjuntos, causando:
- 2 pedidos (R$ 978,21) nao contabilizados como pagos
- "Vendas Aprovadas" mostra R$ 12.604,44 em vez de R$ 13.582,65
- "Pedidos Faturados" mostra 47 em vez de 49

Alem disso, o status **"credito"** (2 ocorrencias no historico) tambem deve ser incluido.

### 2. "Pedidos Captados" exclui cancelados
O codigo atual exclui pedidos com status contendo "cancelad" da contagem de `orders_captured` e `revenue_captured`. Porem, no Magazord, "Pedidos Captados" significa **TODOS** os pedidos realizados no periodo, incluindo cancelados. Isso causa:
- 52 pedidos captados em vez de 61 (faltam 9 cancelados)
- Receita Captada R$ 14.449,84 em vez de R$ 17.528,18

### 3. Dia 16/02 sem dados
Nenhum pedido foi sincronizado para 16/02/2026. Pode ser um dia sem pedidos reais ou uma falha na sincronizacao. Apos corrigir os itens acima e re-sincronizar, o dado sera verificado.

### 4. Google Ads - Token expirado (invalid_grant)
O token de autorizacao do Google Ads da Upper expirou ou foi revogado. A integracao precisa ser reconectada pelo usuario via OAuth. Nao ha `client_id`/`client_secret` nas credenciais (usa OAuth da plataforma), entao o fluxo de reconexao padrao resolve.

---

## Plano de Correcao

### Etapa 1: Corrigir PAID_STATUSES e INVOICED_STATUSES no sync-magazord

No arquivo `supabase/functions/sync-magazord/index.ts`, adicionar aos conjuntos:

**PAID_STATUSES** - adicionar:
- `"credito e cadastro aprovados"`
- `"credito"`

**INVOICED_STATUSES** - adicionar:
- `"credito e cadastro aprovados"`
- `"credito"`

### Etapa 2: Remover exclusao de cancelados em "captured"

Na logica de agregacao (por volta da linha 400), o bloco que verifica `cancelled` e pula a contagem de `orders_captured` deve ser removido. Todos os pedidos devem contar como captados, independente do status.

Antes:
```text
const cancelled = normalizeStatus(status).includes("cancelad");
if (!cancelled) {
  agg.orders_captured++;
  agg.revenue_captured += values.total;
  ...
}
```

Depois:
```text
// Captados = TODOS os pedidos (incluindo cancelados)
agg.orders_captured++;
agg.revenue_captured += values.total;
agg.revenue_products_captured += subtotalCalc;
agg.shipping_captured += values.shipping;
agg.discount_captured += values.discount;
```

### Etapa 3: Deploy e Re-sincronizacao

1. Deploy da edge function atualizada
2. Re-sincronizar dados da Upper para o periodo de fevereiro
3. Validar os numeros contra a imagem de referencia

### Etapa 4: Google Ads - Reconexao

O usuario precisara reconectar a integracao do Google Ads da Upper via o fluxo OAuth na pagina de integracoes. O token atual retorna `invalid_grant` (expirado/revogado).

---

## Secao Tecnica

### Arquivo modificado:
- `supabase/functions/sync-magazord/index.ts`

### Mudancas especificas:

1. **Linhas 30-45**: Adicionar `"credito e cadastro aprovados"` e `"credito"` ao `PAID_STATUSES`
2. **Linhas 47-55**: Adicionar `"credito e cadastro aprovados"` e `"credito"` ao `INVOICED_STATUSES`  
3. **Linhas ~395-403**: Remover a condicao `if (!cancelled)` do bloco de agregacao de captados, mantendo todos os pedidos na contagem

### Impacto:
- Apenas pedidos Magazord sao afetados
- Retrocompativel: pedidos ja marcados como `is_paid` nao mudam
- Pedidos com status "credito e cadastro aprovados" passarao a ter `is_paid: true` na tabela `ecommerce_orders`
- A contagem de `orders_captured` e `revenue_captured` no `kpi_daily` passara a incluir todos os pedidos

### Validacao pos-correcao:
Apos re-sync, os valores devem bater:
- Pedidos Captados: 61
- Receita Captada: ~R$ 17.528,18
- Pedidos Faturados: 49
- Vendas Aprovadas: ~R$ 13.582,65

