

# Correção: Login Resiliente a Falhas de Conexão com o Banco

## Diagnóstico

A autenticação (sign-in) funciona normalmente -- o usuário recebe um token JWT. Porém, todas as consultas subsequentes ao banco de dados (`app_users`, `user_roles`, `org_members`) estão falhando com `net::ERR_FAILED`.

Isso causa um deadlock no fluxo de login: o `useEffect` de redirect na LoginPage aguarda que `profileLoading`, `roleLoading`, `orgLoading`, `orgContextLoading` e `accountLoading` finalizem, mas como as queries falham silenciosamente, o estado fica inconsistente e o redirect nunca dispara.

## Solucao

Tornar o fluxo de login resiliente a falhas temporarias de banco, com duas abordagens complementares:

### 1. AuthContext -- Tratamento de Erro com Retry

No `fetchAppUser`, `checkSuperadmin` e `fetchUserOrganization`, adicionar:
- Log explicito de erro
- Garantir que os estados `Loading` sempre cheguem a `false` mesmo com falha
- Adicionar um retry automatico (1 tentativa apos 2 segundos) quando a primeira chamada falha

### 2. LoginPage -- Timeout Inteligente com Feedback

Ao inves de esperar indefinidamente que todas as flags resolvam:
- Manter o timeout de 15 segundos como fallback
- Adicionar um segundo timeout de 5 segundos que mostra uma mensagem "A conexao esta lenta..." sem travar o fluxo
- Se apos 15 segundos o redirect nao aconteceu: forcar navegacao para `/org` (que ja tem seus proprios guards)

### 3. AuthContext -- Fallback para estados quando queries falham

Quando `fetchAppUser` falha (retorna null por erro de rede):
- Setar `hasOrganization` como `null` (indeterminado) ao inves de `false`
- Isso evita redirecionar incorretamente para `/onboarding/create-org` quando o banco esta fora

### 4. OrgProtectedRoute -- Retry ao Detectar Estado Indeterminado

Se `hasOrganization === null` apos o carregamento completo, tentar recarregar os dados uma vez antes de mostrar o spinner infinito.

---

## Arquivos a Modificar

| Arquivo | Alteracao |
|---------|-----------|
| `src/contexts/AuthContext.tsx` | Adicionar retry com delay nas 3 funcoes de fetch; garantir estados consistentes em caso de erro |
| `src/pages/auth/LoginPage.tsx` | Adicionar feedback visual "conexao lenta" apos 5s; manter fallback de 15s |

---

## Detalhes Tecnicos

### AuthContext -- fetchAppUser com retry

```typescript
const fetchAppUser = async (authUserId: string, retryCount = 0): Promise<string | null> => {
  setProfileLoading(true);
  try {
    const { data: appUserData, error } = await supabase
      .from("app_users")
      .select("*")
      .eq("auth_user_id", authUserId)
      .maybeSingle();

    if (error) {
      console.error("Error fetching app user:", error);
      // Retry once after 2 seconds
      if (retryCount < 1) {
        await new Promise(r => setTimeout(r, 2000));
        return fetchAppUser(authUserId, retryCount + 1);
      }
      return null;
    }
    // ... rest of logic
  } catch (error) {
    console.error("Network error fetching app user:", error);
    if (retryCount < 1) {
      await new Promise(r => setTimeout(r, 2000));
      return fetchAppUser(authUserId, retryCount + 1);
    }
    return null;
  } finally {
    setProfileLoading(false);
  }
};
```

### LoginPage -- Feedback visual

```typescript
const [slowConnection, setSlowConnection] = useState(false);

// Show "slow connection" message after 5s
useEffect(() => {
  if (!isLoading) {
    setSlowConnection(false);
    return;
  }
  const timer = setTimeout(() => setSlowConnection(true), 5000);
  return () => clearTimeout(timer);
}, [isLoading]);
```

No JSX do botao:
```tsx
{isLoading && slowConnection && (
  <p className="text-sm text-muted-foreground text-center">
    A conexao esta lenta. Aguarde um momento...
  </p>
)}
```

Mesma logica de retry sera aplicada a `checkSuperadmin` e `fetchUserOrganization`.

