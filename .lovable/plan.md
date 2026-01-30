
# Correção: Flickering e Loop Infinito no Carregamento de Conta (Mobile/Tablet)

## Problema Identificado

O aplicativo entra em um **loop de re-renderização** ao carregar contas em dispositivos móveis, causando flickering contínuo da tela "Carregando conta...".

### Causas Raiz

| Local | Problema |
|-------|----------|
| `AccountContext.tsx` linha 144 | `refreshAccounts` inclui `currentAccount` nas dependências do `useCallback`, criando dependência circular |
| `AccountContext.tsx` linha 155 | `useEffect` depende de `refreshAccounts`, que é recriado a cada mudança de `currentAccount` |
| `AccountProtectedRoute.tsx` linhas 41-43 | Chama `setCurrentAccount()` durante a renderização (fora de `useEffect`), causando re-renders |

### Fluxo do Bug

```text
1. Usuário acessa /account/:id
2. AccountProtectedRoute renderiza
3. setCurrentAccount() chamado DURANTE render (linha 42)
4. currentAccount muda
5. refreshAccounts é recriado (dependência currentAccount)
6. useEffect dispara refreshAccounts()
7. setIsLoading(true) → mostra "Carregando..."
8. Fetch conclui → setCurrentAccountState()
9. Volta para passo 4 → LOOP INFINITO
```

---

## Solução

### 1. Remover `currentAccount` das dependências do `refreshAccounts`

O `currentAccount` não deveria ser uma dependência, pois o callback apenas **lê** o valor atual para decisões internas, não precisa ser recriado quando ele muda.

```typescript
// ANTES (linha 144)
}, [appUser?.id, currentOrg, currentAccount]);

// DEPOIS
}, [appUser?.id, currentOrg]);
```

**Nota**: Para acessar o valor atual de `currentAccount` sem criar dependência, usaremos uma referência (`useRef`) que é atualizada a cada render.

### 2. Mover `setCurrentAccount` para `useEffect` no AccountProtectedRoute

Chamadas que alteram estado devem estar dentro de `useEffect`, não durante o render:

```typescript
// ANTES (linhas 41-43)
if (currentAccount?.id !== accountId) {
  setCurrentAccount(targetAccount);
}

// DEPOIS
useEffect(() => {
  if (accountId && targetAccount && currentAccount?.id !== accountId) {
    setCurrentAccount(targetAccount);
  }
}, [accountId, targetAccount?.id, currentAccount?.id, setCurrentAccount]);
```

### 3. Evitar `setIsLoading(true)` se já estiver carregando

Adicionar guard para evitar re-fetch desnecessário:

```typescript
const refreshAccounts = useCallback(async () => {
  if (!appUser?.id || !currentOrg) { /* ... */ }
  
  // Evitar re-fetch se já está carregando
  if (isLoading) return;
  
  setIsLoading(true);
  // ...
}, [appUser?.id, currentOrg]);
```

---

## Arquivos a Modificar

| Arquivo | Mudança |
|---------|---------|
| `src/contexts/AccountContext.tsx` | Remover dependência circular, adicionar ref para currentAccount, guard de isLoading |
| `src/components/auth/AccountProtectedRoute.tsx` | Mover setCurrentAccount para useEffect |

---

## Detalhes Técnicos

### AccountContext.tsx - Mudanças

```typescript
// Adicionar ref para evitar dependência circular
const currentAccountRef = useRef<Account | null>(null);

// Atualizar ref quando currentAccount mudar
useEffect(() => {
  currentAccountRef.current = currentAccount;
}, [currentAccount]);

const refreshAccounts = useCallback(async () => {
  if (!appUser?.id || !currentOrg) {
    setAccounts([]);
    setMemberships([]);
    setCurrentAccountState(null);
    setIsLoading(false);
    return;
  }

  setIsLoading(true);
  try {
    // ... fetch logic ...
    
    // Usar ref ao invés de currentAccount diretamente
    const current = currentAccountRef.current;
    
    if (savedAccount) {
      setCurrentAccountState(savedAccount);
    } else if (!current && accts.length > 0) {
      setCurrentAccountState(accts[0]);
    } else if (current && !accts.find(a => a.id === current.id)) {
      setCurrentAccountState(accts[0] || null);
    }
  } catch (error) {
    console.error("Error in refreshAccounts:", error);
  } finally {
    setIsLoading(false);
  }
}, [appUser?.id, currentOrg]); // SEM currentAccount
```

### AccountProtectedRoute.tsx - Mudanças

```typescript
// Mover lógica de sync para useEffect
useEffect(() => {
  if (!accountId || !accounts.length) return;
  
  const targetAccount = accounts.find(a => a.id === accountId);
  if (targetAccount && currentAccount?.id !== accountId) {
    setCurrentAccount(targetAccount);
  }
}, [accountId, accounts, currentAccount?.id, setCurrentAccount]);

// O render não deve mais chamar setCurrentAccount
// Apenas verificar se tem acesso e redirecionar se necessário
```

---

## Resultado Esperado

- **Zero flickering** ao carregar contas
- **Uma única chamada** para `ecommerce_accounts` (não mais duplicadas)
- **Funcionamento correto** em mobile, tablet e desktop
- **Mantém isolamento de dados** entre contas (query cache é limpo corretamente na troca)
