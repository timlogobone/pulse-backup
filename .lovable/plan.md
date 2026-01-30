
# Diagnóstico: Loop de Carregamento e Flickering em Mobile/Tablet (Ainda Persistente)

## Análise da Correção Anterior

A correção implementada anteriormente focou em:
1. **AccountContext.tsx**: Remover `currentAccount` das dependências do `refreshAccounts` usando `useRef`
2. **AccountProtectedRoute.tsx**: Mover `setCurrentAccount` para um `useEffect`

Porém, o problema **persiste**, indicando que há **outro ponto de loop** não identificado.

## Nova Investigação - Dependência Circular Descoberta

Ao analisar o código atual, identifiquei um **loop de dependência crítico** que a correção anterior NÃO resolveu:

### O Loop Real (Linha 172 do AccountContext.tsx)

```typescript
// Linha 163-172
useEffect(() => {
  if (currentOrg) {
    refreshAccounts();
  } else {
    setAccounts([]);
    setMemberships([]);
    setCurrentAccountState(null);
    setIsLoading(false);
  }
}, [currentOrg, refreshAccounts]); // ❌ PROBLEMA AQUI
```

**Por que isso causa loop:**

1. `refreshAccounts` está nas dependências do `useEffect` (linha 172)
2. `refreshAccounts` é recriado quando `appUser.id` ou `currentOrg` mudam (linha 161)
3. `currentOrg` também está nas dependências do `useEffect` (linha 172)
4. **Loop**: Mudança em `currentOrg` → recria `refreshAccounts` → dispara `useEffect` → chama `refreshAccounts()` → pode modificar estado → re-render → recria `refreshAccounts` → **LOOP INFINITO**

### Agravante: OrgContext também tem dependência circular

No `OrgContext.tsx` (linha 123):

```typescript
}, [appUser?.id, currentOrg]); // ❌ refreshOrganizations depende de currentOrg
```

E no `useEffect` (linha 134):

```typescript
}, [authLoading, appUser, refreshOrganizations]); // ❌ Loop potencial
```

## Sintomas Observados

| Comportamento | Causa |
|---------------|-------|
| Tela fica piscando | Múltiplos re-renders causados pelo loop do `useEffect` |
| "Carregando conta..." infinito | `setIsLoading(true)` é chamado repetidamente sem completar |
| Mobile/Tablet mais afetado | Redes mais lentas expõem mais o problema; múltiplas requisições simultâneas |
| Requisições duplicadas (network logs) | `refreshAccounts()` é chamado várias vezes antes de completar |

## Solução Completa

### 1. AccountContext.tsx - Remover `refreshAccounts` das dependências do useEffect

**Problema atual (linha 172):**
```typescript
}, [currentOrg, refreshAccounts]); // ❌ refreshAccounts como dependência
```

**Solução:**
```typescript
}, [currentOrg]); // ✅ Apenas currentOrg
```

**Justificativa**: 
- `refreshAccounts` já usa `currentOrg` internamente (linha 84)
- Não há necessidade de re-executar o `useEffect` quando `refreshAccounts` é recriado
- A mudança de `currentOrg` sozinha já é suficiente para disparar o fetch

### 2. OrgContext.tsx - Mesma correção

**Problema atual (linha 134):**
```typescript
}, [authLoading, appUser, refreshOrganizations]); // ❌
```

**Solução:**
```typescript
}, [authLoading, appUser]); // ✅ Remover refreshOrganizations
```

### 3. Adicionar guard adicional no AccountProtectedRoute (opcional, mas recomendado)

Para evitar que `setCurrentAccount` seja chamado desnecessariamente mesmo no `useEffect`:

```typescript
useEffect(() => {
  if (!accountId || !targetAccount) return;
  // ✅ Adicionar verificação se realmente mudou
  if (currentAccount?.id !== accountId) {
    setCurrentAccount(targetAccount);
  }
}, [accountId, targetAccount, currentAccount?.id, setCurrentAccount]);
```

Isso **já está implementado** (linha 25-27 do AccountProtectedRoute.tsx), então não precisa de alteração.

## Arquivos a Modificar

| Arquivo | Linha | Mudança |
|---------|-------|---------|
| `src/contexts/AccountContext.tsx` | 172 | Remover `refreshAccounts` do array de dependências |
| `src/contexts/OrgContext.tsx` | 134 | Remover `refreshOrganizations` do array de dependências |

## Por que a correção anterior não funcionou?

A correção anterior focou em:
- Remover `currentAccount` das dependências de `refreshAccounts` (✅ correto)
- Mover `setCurrentAccount` para `useEffect` (✅ correto)

Mas **não corrigiu** o problema principal:
- O `useEffect` que chama `refreshAccounts()` ainda tinha `refreshAccounts` como dependência
- Isso criava um loop separado: mudança de org → recria callback → dispara useEffect → chama fetch → ciclo continua

## Fluxo Corrigido

```
1. Usuário navega para /account/:id
2. AccountProtectedRoute renderiza
3. useEffect sincroniza currentAccount com URL (APENAS SE MUDOU)
4. currentOrg muda (se necessário)
5. useEffect em AccountContext detecta mudança de currentOrg
6. refreshAccounts() é chamado UMA VEZ
7. setIsLoading(true) → fetch → setCurrentAccountState() → setIsLoading(false)
8. Re-render com dados carregados
9. FIM (sem loop)
```

## Resultado Esperado

- **Zero flickering**: Uma única chamada de fetch
- **Carregamento rápido**: Apenas um ciclo de loading
- **Mobile/Tablet funcionando**: Sem requisições duplicadas
- **Logs de rede limpos**: Uma única requisição para `ecommerce_accounts` quando troca de conta

## Testes Necessários Após Correção

1. **Tablet/Mobile**: Abrir app e navegar entre contas
2. **Network tab**: Verificar apenas 1 requisição para `ecommerce_accounts` por troca
3. **Console**: Verificar ausência de logs de "Error fetching accounts" múltiplos
4. **UI**: Tela não deve piscar, loading deve aparecer apenas uma vez
