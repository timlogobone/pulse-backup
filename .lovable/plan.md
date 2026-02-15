

## Corrigir Funil de Conversao para contar Usuarios unicos (nao eventos)

### Problema

O funil atualmente conta **disparos de eventos** do GA4 (`addToCarts`, `checkouts`, `ecommercePurchases`), o que infla os numeros. Exemplo do dia 12/02:

| Etapa | Atual (eventos) | Correto (usuarios) |
|---|---|---|
| View Item | 2.497 | 470 |
| Add to Cart | 785 | 94 |
| Checkout | 44 | 23 |

A mesma pessoa adicionando 5 produtos ao carrinho conta como 5 eventos, mas deveria contar como 1 usuario.

### Solucao

Adicionar um **5o relatorio GA4** na sincronizacao que busca `totalUsers` por `eventName`, retornando a contagem de usuarios unicos que dispararam cada evento do funil.

### Mudancas

**1. Edge Function `sync-ga4` -- novo relatorio**

Criar funcao `fetchGA4FunnelUsers()` que chama a GA4 Data API com:
- Dimensoes: `date`, `eventName`
- Metricas: `totalUsers`
- Filtro: `eventName` in (`view_item`, `add_to_cart`, `begin_checkout`)

Isso retorna usuarios unicos por evento por dia, exatamente como o GA4 mostra na UI.

**2. Migracao de schema -- 3 novas colunas em `kpi_daily`**

```text
users_view_item   BIGINT DEFAULT 0
users_add_to_cart BIGINT DEFAULT 0
users_begin_checkout BIGINT DEFAULT 0
```

As colunas antigas (`add_to_cart`, `initiate_checkout`, `view_page`) continuam existindo para nao quebrar outros dashboards que usam contagem de eventos.

**3. Upsert no sync-ga4**

Parsear o novo relatorio e adicionar os 3 campos ao upsert existente do `kpi_daily`. Se o relatorio falhar (retrocompatibilidade), os campos ficam zerados.

**4. Hook `useTrafficAnalysis` -- usar novas colunas no funil**

Alterar a construcao do `FunnelData` para:
- `viewItem`: usar `users_view_item` (novo) em vez de somar `view_item` do `kpi_daily_by_product`
- `addToCart`: usar `users_add_to_cart` (novo) em vez de `add_to_cart` (eventos)
- `checkout`: usar `users_begin_checkout` (novo) em vez de `initiate_checkout` (eventos)
- `purchase`: ja usa `paidOrdersCount` do ecommerce (correto, nao muda)
- `users`: continua usando `users` do kpi_daily (correto)

Remover a query ao `kpi_daily_by_product` que era usada apenas para inflar o funil com contagens de eventos de produto.

**5. Tabela historica mensal do funil**

Aplicar a mesma logica para a tabela `TrafficFunnelHistoryTable` -- usar as novas colunas de usuarios unicos por mes.

### O que NAO muda

- Compras continuam vindo da plataforma de ecommerce (`ecommerce_orders.is_paid`)
- Metricas de eventos (cards de "Eventos Add to Cart", etc.) continuam usando as colunas antigas
- Nenhuma outra aba e afetada

### Fluxo apos implementacao

Apos o deploy, sera necessario **re-sincronizar o GA4** para preencher as novas colunas com dados historicos. Dados antigos (antes da re-sync) mostrarao zero nos novos campos ate a proxima sincronizacao completa.

### Secao tecnica

**Arquivos editados:**
- `supabase/functions/sync-ga4/index.ts` -- adicionar `fetchGA4FunnelUsers()`, parsear resultado, incluir no upsert
- `src/hooks/useTrafficAnalysis.ts` -- usar `users_view_item`, `users_add_to_cart`, `users_begin_checkout` no funil
- Migracao SQL para as 3 colunas

**Request GA4 API (novo relatorio):**
```text
dimensions: [date, eventName]
metrics: [totalUsers]
dimensionFilter: eventName IN (view_item, add_to_cart, begin_checkout)
```

