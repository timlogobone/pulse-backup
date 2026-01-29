

# Plano: Correção do Isolamento de Dados no Creative Radar

## Diagnóstico

Após investigação detalhada, identifiquei que:

1. **Os dados no banco estão corretos** - Apenas a conta Criare tem registros em `meta_ad_insights`
2. **As políticas RLS estão corretas** - Filtram por `account_id` usando `can_access_account()`
3. **O hook `useCreativeRadar` filtra por `accountId`** - A query inclui `.eq("account_id", accountId)`

O problema está no **timing de atualização do React Query** quando o usuário troca de conta. A queryKey `["creative-radar", accountId, ...]` deveria invalidar automaticamente, mas pode haver um estado stale sendo exibido momentaneamente.

---

## Causa Raiz

O hook `useCreativeRadar` usa:

```typescript
const { currentAccount } = useApp();
const accountId = currentAccount?.id;
```

Quando a conta muda:
1. O `accountId` na queryKey muda
2. Mas o React Query pode mostrar dados em cache da query anterior enquanto busca os novos dados
3. Se a nova conta não tem dados, pode parecer que ainda está mostrando a conta anterior

Além disso, a aba "Histórico" no Integrações está funcionando corretamente (confirmado pela requisição de rede mostrando filtro correto).

---

## Soluções

### 1. Limpar Cache ao Trocar de Conta

Adicionar lógica para resetar os dados quando o `accountId` muda para evitar mostrar dados stale.

### 2. Adicionar `placeholderData: undefined` 

Evitar que o React Query use dados de cache de outras contas.

### 3. Validar Estado de Loading

Mostrar skeleton/loading enquanto busca dados da nova conta em vez de mostrar dados antigos.

---

## Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `src/hooks/useCreativeRadar.ts` | Adicionar `placeholderData: undefined` e melhorar lógica de reset |
| `src/pages/app/CreativeRadarPage.tsx` | Resetar estado de filtros ao trocar de conta |

---

## Mudanças Detalhadas

### 1. `src/hooks/useCreativeRadar.ts`

Adicionar opções ao React Query para evitar mostrar dados stale:

```typescript
return useQuery({
  queryKey: ["creative-radar", accountId, days, campaignId, adsetId],
  queryFn: async () => {
    // ... existing code ...
  },
  enabled: !!accountId,
  staleTime: 5 * 60 * 1000,
  // NOVO: Evitar dados de cache de outras contas
  placeholderData: undefined,
  // NOVO: Refetch quando a conta mudar
  refetchOnMount: "always",
});
```

### 2. `src/pages/app/CreativeRadarPage.tsx`

Resetar filtros quando a conta muda:

```typescript
import { useEffect } from "react";

// Dentro do componente:
const previousAccountId = useRef(currentAccount?.id);

useEffect(() => {
  if (previousAccountId.current !== currentAccount?.id) {
    // Reset filters when account changes
    setCampaignId(null);
    setAdsetId(null);
    previousAccountId.current = currentAccount?.id;
  }
}, [currentAccount?.id]);
```

### 3. Adicionar Indicador Visual de Conta Atual

Para evitar confusão, podemos adicionar um badge mostrando qual conta está sendo visualizada:

```typescript
<PageHeader
  title="Creative Radar"
  description={`Monitore os criativos de ${currentAccount?.name || "..."}`}
/>
```

---

## Seção Técnica

### React Query e Cache por QueryKey

O React Query cacheia dados por `queryKey`. Quando o `accountId` muda:
1. A nova queryKey é `["creative-radar", "novo-id", 30, null, null]`
2. Se não há cache para essa key, mostra `undefined` ou loading
3. Se há cache (de visita anterior), pode mostrar dados antigos

A opção `placeholderData: undefined` força o React Query a não usar nenhum dado placeholder enquanto busca os novos dados.

### Problema de Timing com useApp

O hook `useApp` pode ter um delay entre o clique no seletor de conta e a atualização do estado. Durante esse delay, queries podem ser executadas com o `accountId` antigo.

A solução adicional seria:
1. Usar `isFetching` para mostrar loading durante a transição
2. Ou usar `isPreviousData` do React Query para detectar dados stale

---

## Resultado Esperado

1. Ao trocar de conta, os dados do Creative Radar serão limpos imediatamente
2. Um loading será exibido enquanto busca os dados da nova conta
3. Os filtros de campanha/adset serão resetados ao trocar de conta
4. O nome da conta atual será exibido no header para evitar confusão

