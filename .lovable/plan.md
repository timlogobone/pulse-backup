
# Correção Completa: Sistema Multi-Tenant - Permissões, Acessos e Convites

## Problemas Identificados

### 1. Org Owner/Admin nao ve menu Configuracoes ao entrar em uma loja
**Causa raiz**: Quando o org_owner entra numa conta onde NAO esta na tabela `account_members` (ex: Criare Fitness, Feed Zone, Letty Cosmeticos), o `AccountContext` retorna `currentAccountRole = null`. O `AccountLayout` faz fallback para `"account_viewer"`, que por padrao tem TODAS as permissoes de Configuracoes bloqueadas.

**Correcao**: No `AccountLayout` e no `AccountProtectedRoute`, tratar `isOrgAdmin` e `isSuperadmin` como acesso total (equivalente a `account_admin`), independente de existir registro em `account_members`.

### 2. Nao ha painel na organizacao para gerenciar permissoes por conta
**Problema**: A pagina `AccountMembersPage` permite gerenciar permissoes individuais de membros, mas o org owner precisa acessar CADA conta separadamente. Nao existe uma visao centralizada na organizacao.

**Correcao**: Adicionar na pagina `OrgUsersPage` (/org/users) a capacidade de ver e gerenciar em quais contas cada usuario esta e com quais papeis/permissoes. Incluir um botao para atribuir usuarios a contas diretamente da visao da organizacao.

### 3. Falta opcao de atribuir usuarios existentes da org a contas
**Problema**: Hoje so e possivel atribuir usuarios a contas via convite (OrgInvitesPage) ou pela tela de Membros dentro de cada conta. Nao ha fluxo direto do org owner para dizer "usuario X agora tem acesso a conta Y com papel Z".

**Correcao**: Na pagina OrgUsersPage, adicionar botao "Gerenciar Acessos" para cada membro, com um sheet/dialog que mostra todas as contas da org e permite atribuir/remover acesso e definir o papel.

## Plano de Implementacao

### Etapa 1: Corrigir getEffectivePermissions para org admins e superadmins

**Arquivo**: `src/lib/permissions.ts`
- Adicionar parametro opcional `isOrgAdminOrSuper` a funcao `getEffectivePermissions`
- Quando `true`, retornar todas as permissoes como `true` (mesmo comportamento de account_admin)

**Arquivo**: `src/components/layouts/AccountLayout.tsx`
- No calculo de `effectivePermissions`, passar `isOrgAdmin || isSuperadmin` para a funcao
- Isso garante que org owners vejam TODOS os menus ao entrar em qualquer conta

**Arquivo**: `src/components/auth/AccountProtectedRoute.tsx`
- Adicionar check de `isOrgAdmin` (do OrgContext) alem do `isSuperadmin` existente
- Org admins terao bypass de permissao em todas as rotas

### Etapa 2: Adicionar gestao de acessos na pagina OrgUsersPage

**Arquivo**: `src/pages/org/OrgUsersPage.tsx`
- Adicionar botao "Gerenciar Acessos" em cada linha de membro
- Ao clicar, abrir um Sheet lateral mostrando:
  - Lista de todas as contas da org
  - Para cada conta: checkbox de acesso + seletor de papel (admin/member/viewer)
  - Botao de salvar que faz upsert em `account_members`
- Adicionar coluna "Contas" na tabela mostrando quantas contas o usuario tem acesso

### Etapa 3: Melhorar a pagina AccountMembersPage

**Arquivo**: `src/pages/account/AccountMembersPage.tsx`
- Verificar que org admins (sem registro em account_members) podem acessar e gerenciar a pagina
- O `isAccountAdmin` do AccountContext ja contempla `isOrgAdmin`, entao a UI deve funcionar corretamente apos Etapa 1

### Etapa 4: Contexto - garantir que AccountContext exponha isOrgAdmin

**Arquivo**: `src/contexts/AccountContext.tsx`
- Ja esta correto: `isAccountAdmin` inclui `isOrgAdmin` (linha 70)
- Verificar que `currentPermissions` nao bloqueia org admins mesmo quando null

## Detalhes Tecnicos

### Mudanca em getEffectivePermissions
```typescript
export function getEffectivePermissions(
  role: string,
  customPermissions?: Record<string, boolean> | null,
  isOrgAdminOrSuper?: boolean // NOVO parametro
): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  for (const perm of FEATURE_PERMISSIONS) {
    if (role === "account_admin" || isOrgAdminOrSuper) {
      result[perm.key] = true;
    } else {
      // ... logica existente
    }
  }
  return result;
}
```

### Mudanca em AccountLayout (effectivePermissions)
```typescript
const effectivePermissions = useMemo(() => {
  return getEffectivePermissions(
    currentAccountRole || "account_viewer",
    currentPermissions,
    isAccountAdmin // Ja inclui isOrgAdmin e isSuperadmin
  );
}, [currentAccountRole, currentPermissions, isAccountAdmin]);
```

### Mudanca em AccountProtectedRoute
```typescript
// Adicionar isOrgAdmin ao bypass
const { isOrgAdmin } = useOrg();

const isRouteAllowed = useMemo(() => {
  if (isSuperadmin === true || isOrgAdmin) return true;
  // ... resto da logica existente
}, [/* ... */, isOrgAdmin]);
```

### Novo componente: Sheet de Gestao de Acessos (OrgUsersPage)
- Consulta `account_members` para o usuario selecionado
- Consulta `ecommerce_accounts` para listar todas as contas da org
- Permite insert/update/delete em `account_members` para cada conta
- Chama `update_org_usage` apos cada mudanca

## Arquivos Afetados

1. `src/lib/permissions.ts` - Adicionar parametro isOrgAdminOrSuper
2. `src/components/layouts/AccountLayout.tsx` - Passar isAccountAdmin para getEffectivePermissions
3. `src/components/auth/AccountProtectedRoute.tsx` - Adicionar bypass para isOrgAdmin
4. `src/pages/org/OrgUsersPage.tsx` - Adicionar gestao de acessos por conta (Sheet lateral)

## O que NAO muda
- Banco de dados (nenhuma migration necessaria)
- Paginas de convite (ja funcionais)
- AccountMembersPage (ja funcional, so precisa que a Etapa 1 desbloqueie o acesso)
- RLS policies (ja corretas)
- Outros layouts ou contexts
