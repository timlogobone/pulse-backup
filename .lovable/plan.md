
# Correção: Criar Conta via Função SECURITY DEFINER

## Problema

Apesar das policies estarem agora PERMISSIVE, a criação de conta continua falhando. A raiz do problema é que a cadeia `auth.uid()` -> `is_org_admin()` -> INSERT pode falhar por timing issues no JWT, especialmente após o `refreshSession()`.

## Solução

Criar uma função `create_ecommerce_account()` no banco (SECURITY DEFINER) que faz tudo internamente -- igual ao padrão ja usado em `create_organization()`.

### Vantagens
- Bypassa RLS completamente (SECURITY DEFINER)
- Validacao de permissao feita dentro da funcao
- Operacao atomica: cria conta + adiciona membro + atualiza usage em uma unica chamada
- Padrao consistente com `create_organization`

---

## Funcao SQL: `create_ecommerce_account`

```sql
CREATE FUNCTION create_ecommerce_account(
  _org_id UUID,
  _name TEXT,
  _platform TEXT DEFAULT NULL,
  _segment TEXT DEFAULT 'fashion',
  _timezone TEXT DEFAULT 'America/Sao_Paulo',
  _currency TEXT DEFAULT 'BRL'
) RETURNS jsonb
```

A funcao:
1. Valida que o usuario esta autenticado (`auth.uid()`)
2. Busca o `app_user_id`
3. Verifica que o usuario e `org_owner` ou `org_admin` na org
4. Cria a conta em `ecommerce_accounts`
5. Adiciona o criador como `account_admin` em `account_members`
6. Atualiza `org_usage`
7. Retorna JSON com sucesso e dados da conta

---

## Arquivos a Modificar

| Arquivo | Alteracao |
|---------|-----------|
| Nova migracao SQL | Criar funcao `create_ecommerce_account` |
| `src/components/org/CreateAccountDialog.tsx` | Substituir inserts manuais por `supabase.rpc('create_ecommerce_account', {...})` |

---

## Codigo do Componente (simplificado)

```typescript
const { data, error } = await supabase.rpc('create_ecommerce_account', {
  _org_id: currentOrg.id,
  _name: name,
  _platform: platform || null,
  _segment: segment,
  _timezone: timezone,
  _currency: currency,
});
```

Toda a logica de 4 passos (insert conta, buscar app_user, insert membro, update usage) sera substituida por uma unica chamada RPC.
