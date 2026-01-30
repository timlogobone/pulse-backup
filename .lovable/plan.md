# Plano de Arquitetura Multi-Tenant SaaS Self-Serve

## Resumo Executivo

Refatoração completa do sistema para implementar arquitetura multi-tenant SaaS self-serve com:
- Hierarquia clara: Super Admin → Organização → Conta → Usuário
- Onboarding self-serve com aprovação de organização
- Painéis separados por nível de acesso
- Slugs limpos e previsíveis
- Isolamento total de dados via RLS

---

## Fase 1: Schema do Banco de Dados

### 1.1 Alterações na tabela `organizations`

```sql
-- Adicionar campos para self-serve
ALTER TABLE organizations ADD COLUMN status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'suspended'));
ALTER TABLE organizations ADD COLUMN approved_at TIMESTAMPTZ;
ALTER TABLE organizations ADD COLUMN approved_by UUID;

-- Garantir unicidade do slug
CREATE UNIQUE INDEX IF NOT EXISTS organizations_slug_unique ON organizations(slug) WHERE slug IS NOT NULL;
```

### 1.2 Função de Geração de Slug

```sql
CREATE OR REPLACE FUNCTION generate_org_slug(org_name TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base_slug TEXT;
  final_slug TEXT;
  counter INT := 0;
  suffixes TEXT[] := ARRAY['br', 'group', 'commerce', 'team', 'hub'];
BEGIN
  -- Normalizar: lowercase, remover acentos, espaços → hífen
  base_slug := lower(unaccent(org_name));
  base_slug := regexp_replace(base_slug, '[^a-z0-9\s-]', '', 'g');
  base_slug := regexp_replace(base_slug, '\s+', '-', 'g');
  base_slug := regexp_replace(base_slug, '-+', '-', 'g');
  base_slug := trim(both '-' from base_slug);
  
  -- Tentar slug base
  final_slug := base_slug;
  IF NOT EXISTS (SELECT 1 FROM organizations WHERE slug = final_slug) THEN
    RETURN final_slug;
  END IF;
  
  -- Tentar sufixos semânticos
  FOREACH suffix IN ARRAY suffixes LOOP
    final_slug := base_slug || '-' || suffix;
    IF NOT EXISTS (SELECT 1 FROM organizations WHERE slug = final_slug) THEN
      RETURN final_slug;
    END IF;
  END LOOP;
  
  -- Fallback incremental
  LOOP
    counter := counter + 2;
    final_slug := base_slug || '-' || counter;
    IF NOT EXISTS (SELECT 1 FROM organizations WHERE slug = final_slug) THEN
      RETURN final_slug;
    END IF;
  END LOOP;
END;
$$;
```

### 1.3 Função de Criação de Organização (Transacional)

```sql
CREATE OR REPLACE FUNCTION create_organization(
  _name TEXT,
  _slug TEXT DEFAULT NULL
)
RETURNS TABLE(org_id UUID, org_slug TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_org_id UUID;
  final_slug TEXT;
  app_user_id UUID;
BEGIN
  -- Obter app_user_id do usuário logado
  SELECT id INTO app_user_id FROM app_users WHERE auth_user_id = auth.uid();
  
  IF app_user_id IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;
  
  -- Gerar slug se não fornecido
  final_slug := COALESCE(_slug, generate_org_slug(_name));
  
  -- Verificar disponibilidade
  IF EXISTS (SELECT 1 FROM organizations WHERE slug = final_slug) THEN
    RAISE EXCEPTION 'Slug already in use';
  END IF;
  
  -- Criar organização
  INSERT INTO organizations (name, slug, status, owner_auth_user_id)
  VALUES (_name, final_slug, 'pending', auth.uid())
  RETURNING id INTO new_org_id;
  
  -- Adicionar usuário como org_owner
  INSERT INTO org_members (org_id, user_id, role, is_active)
  VALUES (new_org_id, app_user_id, 'org_owner', true);
  
  RETURN QUERY SELECT new_org_id, final_slug;
END;
$$;
```

### 1.4 Função de Verificação de Disponibilidade de Slug

```sql
CREATE OR REPLACE FUNCTION check_slug_availability(_slug TEXT)
RETURNS TABLE(available BOOLEAN, suggestions TEXT[])
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_available BOOLEAN;
  alt_slugs TEXT[] := ARRAY[]::TEXT[];
  base_slug TEXT;
  suffixes TEXT[] := ARRAY['br', 'group', 'commerce', 'team'];
  suffix TEXT;
  counter INT;
BEGIN
  is_available := NOT EXISTS (SELECT 1 FROM organizations WHERE slug = _slug);
  
  IF NOT is_available THEN
    base_slug := _slug;
    
    -- Gerar sugestões
    FOREACH suffix IN ARRAY suffixes LOOP
      IF NOT EXISTS (SELECT 1 FROM organizations WHERE slug = base_slug || '-' || suffix) THEN
        alt_slugs := array_append(alt_slugs, base_slug || '-' || suffix);
        IF array_length(alt_slugs, 1) >= 3 THEN
          EXIT;
        END IF;
      END IF;
    END LOOP;
    
    -- Fallback numérico
    counter := 2;
    WHILE array_length(alt_slugs, 1) < 3 LOOP
      IF NOT EXISTS (SELECT 1 FROM organizations WHERE slug = base_slug || '-' || counter) THEN
        alt_slugs := array_append(alt_slugs, base_slug || '-' || counter);
      END IF;
      counter := counter + 1;
    END LOOP;
  END IF;
  
  RETURN QUERY SELECT is_available, alt_slugs;
END;
$$;
```

---

## Fase 2: Estrutura de Rotas

### 2.1 Nova Hierarquia de Rotas

```
/ (Landing Page)
├── /login
├── /signup
├── /forgot-password
│
├── /onboarding
│   ├── /create-org      ← Criar organização (após signup)
│   └── /pending         ← Aguardando aprovação
│
├── /superadmin          ← Painel Super Admin
│   ├── /orgs            ← Gerenciar organizações
│   ├── /accounts        ← Ver todas as contas
│   ├── /users           ← Gerenciar usuários globais
│   ├── /invites         ← Ver todos os convites
│   ├── /plans           ← Gerenciar planos
│   ├── /cortex          ← Base de conhecimento global
│   ├── /feature-flags   ← Feature flags
│   └── /audit           ← Auditoria
│
├── /org                 ← Painel da Organização
│   ├── (root)           ← Seletor de contas ou redirect
│   ├── /accounts        ← Lista de contas
│   ├── /accounts/:id/settings  ← Config da conta
│   ├── /accounts/:id/members   ← Membros da conta
│   ├── /users           ← Usuários da org
│   ├── /users/:id       ← Detalhes do usuário
│   ├── /invites         ← Convites da org
│   └── /settings        ← Configurações da org
│
├── /account/:id         ← Painel da Conta
│   ├── /dashboard       ← Dashboard operacional
│   ├── /overview        ← Visão geral
│   ├── /planning        ← Planejamento
│   ├── /daily           ← Acompanhamento diário
│   ├── /month           ← Acompanhamento mensal
│   ├── /year            ← Acompanhamento anual
│   ├── /forecast        ← Forecast
│   ├── /projections     ← Projeções
│   ├── /creative-radar  ← Creative Radar
│   ├── /orders          ← Pedidos
│   ├── /customers       ← Clientes
│   ├── /integrations    ← Integrações
│   ├── /members         ← Membros da conta
│   ├── /permissions     ← Permissões internas
│   └── /settings        ← Configurações da conta
│
└── /legal
    ├── /terms
    ├── /privacy
    └── /data-deletion
```

### 2.2 Mapeamento de Rotas Antigas → Novas

| Rota Antiga | Rota Nova |
|-------------|-----------|
| `/admin` | `/superadmin` |
| `/admin/users` | `/superadmin/users` |
| `/admin/orgs` | `/superadmin/orgs` |
| `/admin/accounts` | `/superadmin/accounts` |
| `/admin/invites` | `/superadmin/invites` |
| `/admin/plans` | `/superadmin/plans` |
| `/pending` | `/onboarding/pending` |
| `/app/orgs` | `/org` (com lógica de redirect) |
| `/app/org/:orgId/accounts` | `/org/accounts` |
| `/app/org/:orgId/account/:accountId/*` | `/account/:accountId/*` |

---

## Fase 3: Layouts por Nível

### 3.1 SuperAdminLayout

```tsx
// src/components/layouts/SuperAdminLayout.tsx
- Sidebar com navegação de superadmin
- Badge "Superadmin" no header
- Sem seletores de org/conta
- Acesso global
```

### 3.2 OrgLayout

```tsx
// src/components/layouts/OrgLayout.tsx
- Sidebar com navegação da org
- Seletor de organização (se múltiplas)
- Sem seletor de conta (não é contexto de conta)
- Menu: Contas, Usuários, Convites, Configurações
```

### 3.3 AccountLayout

```tsx
// src/components/layouts/AccountLayout.tsx
- Sidebar com navegação operacional
- Header mostra conta atual
- Breadcrumb: Org > Conta > Seção
- Seletor de conta (se múltiplas)
- Menu operacional completo
```

---

## Fase 4: Contextos e Providers

### 4.1 AuthContext (ajustes)

```tsx
// Adicionar campos:
- hasOrganization: boolean | null  // null = checking
- organizationStatus: 'pending' | 'active' | 'suspended' | null
- primaryOrgId: string | null  // primeira org do usuário
```

### 4.2 OrgContext (novo)

```tsx
// src/contexts/OrgContext.tsx
interface OrgContextType {
  currentOrg: Organization | null;
  orgRole: OrgRole | null;
  setCurrentOrg: (org: Organization) => void;
  refreshOrg: () => Promise<void>;
  canManageAccounts: boolean;
  canManageUsers: boolean;
  canManageSettings: boolean;
}
```

### 4.3 AccountContext (novo)

```tsx
// src/contexts/AccountContext.tsx
interface AccountContextType {
  currentAccount: Account | null;
  accountRole: AccountRole | null;
  setCurrentAccount: (account: Account) => void;
  refreshAccount: () => Promise<void>;
  canManageMembers: boolean;
  canManageSettings: boolean;
  canManageIntegrations: boolean;
}
```

---

## Fase 5: Fluxo de Onboarding

### 5.1 Fluxo Completo

```
1. Usuário acessa /signup
2. Cria conta → user_access.status = 'approved' (auto-confirm)
3. Redirect para /onboarding/create-org
4. Digita nome da organização
   - Preview do slug em tempo real
   - Verificação de disponibilidade
   - Sugestões se indisponível
5. Submete → organização criada com status = 'pending'
6. Redirect para /onboarding/pending
7. Super Admin aprova → status = 'active'
8. Usuário faz login → vai para /org
```

### 5.2 Página de Criação de Org

```tsx
// src/pages/onboarding/CreateOrgPage.tsx
- Input para nome da org
- Preview do slug derivado
- Indicador de disponibilidade (check/X)
- Sugestões alternativas se indisponível
- Opção de editar slug manualmente
- Botão "Criar Organização"
```

### 5.3 Página de Pending Approval

```tsx
// src/pages/onboarding/PendingApprovalPage.tsx
- Mensagem amigável de aguardo
- Status da solicitação
- Email de contato
- Botão de logout
```

---

## Fase 6: Lógica de Redirecionamento

### 6.1 Após Login

```tsx
function getPostLoginRedirect(user) {
  // 1. Super Admin → /superadmin
  if (isSuperadmin) return '/superadmin';
  
  // 2. Sem organização → criar
  if (!hasOrganization) return '/onboarding/create-org';
  
  // 3. Org pendente → aguardar
  if (organizationStatus === 'pending') return '/onboarding/pending';
  
  // 4. Uma conta → direto para conta
  if (accountsCount === 1) return `/account/${firstAccountId}`;
  
  // 5. Múltiplas contas → seletor na org
  return '/org';
}
```

### 6.2 Proteção de Rotas

```tsx
// Níveis de proteção:
<SuperAdminRoute>   → isSuperadmin === true
<OrgRoute>          → hasActiveOrg && isOrgMember
<AccountRoute>      → hasAccountAccess via can_access_account()
<OnboardingRoute>   → authenticated && !hasActiveOrg
```

---

## Fase 7: Convites e Atribuições

### 7.1 Fluxo de Convite para Organização

```
Origem: /org/invites
Quem: org_owner, org_admin
Cria: invitations + org_members (após aceite)
Campos: email, org_role
```

### 7.2 Fluxo de Atribuição Org → Conta

```
Origem: /org/accounts/:id/members
Quem: org_owner, org_admin
Cria: account_members
Campos: user_id (da org), account_role
```

### 7.3 Fluxo de Convite Direto para Conta

```
Origem: /account/:id/members
Quem: account_admin
Cria: 
  - org_members (se não existir, como org_member)
  - account_members
Campos: email, account_role
```

---

## Fase 8: RLS Policies

### 8.1 Funções de Segurança (já existentes, revisar)

```sql
-- is_superadmin() ✓
-- is_org_admin(_org_id) ✓
-- is_org_member(_org_id) ✓
-- is_account_member(_account_id) ✓
-- can_access_account(_account_id) ✓
-- can_view_account(_account_id) ✓
```

### 8.2 Policies Críticas

```sql
-- ecommerce_accounts: SELECT via can_view_account()
-- account_members: SELECT via is_org_admin() OR is_account_member()
-- kpi_daily, orders, etc: ALL via can_access_account()
```

---

## Fase 9: Componentes Novos

### 9.1 Onboarding

```
src/pages/onboarding/
├── CreateOrgPage.tsx
├── PendingApprovalPage.tsx
└── components/
    ├── SlugPreview.tsx
    └── SlugAvailability.tsx
```

### 9.2 SuperAdmin

```
src/pages/superadmin/
├── SuperAdminDashboardPage.tsx
├── SuperAdminOrgsPage.tsx
├── SuperAdminAccountsPage.tsx
├── SuperAdminUsersPage.tsx
├── SuperAdminInvitesPage.tsx
├── SuperAdminPlansPage.tsx
├── SuperAdminCortexPage.tsx
└── SuperAdminAuditPage.tsx
```

### 9.3 Org

```
src/pages/org/
├── OrgHomePage.tsx (seletor de contas)
├── OrgAccountsPage.tsx
├── OrgAccountMembersPage.tsx
├── OrgUsersPage.tsx
├── OrgInvitesPage.tsx
└── OrgSettingsPage.tsx
```

### 9.4 Account

```
src/pages/account/
├── AccountDashboardPage.tsx
├── AccountMembersPage.tsx
├── AccountSettingsPage.tsx
└── (outras páginas operacionais migradas)
```

---

## Fase 10: Ordem de Implementação

| # | Fase | Prioridade | Dependências |
|---|------|------------|--------------|
| 1 | Database (schema + funções) | Crítica | - |
| 2 | AuthContext updates | Crítica | Fase 1 |
| 3 | Rotas + Layouts básicos | Alta | Fase 1, 2 |
| 4 | Fluxo de Onboarding | Alta | Fase 1, 2, 3 |
| 5 | Contextos separados (Org, Account) | Média | Fase 3 |
| 6 | Migração de páginas existentes | Média | Fase 3, 5 |
| 7 | Sistema de convites refatorado | Média | Fase 5 |
| 8 | Páginas SuperAdmin | Baixa | Fase 3 |
| 9 | Feature flags, Audit, Cortex | Baixa | Fase 8 |

---

## Arquivos a Criar

```
src/
├── contexts/
│   ├── OrgContext.tsx (novo)
│   └── AccountContext.tsx (novo)
├── components/
│   ├── auth/
│   │   ├── SuperAdminRoute.tsx (novo)
│   │   ├── OrgRoute.tsx (novo)
│   │   ├── AccountRoute.tsx (novo)
│   │   └── OnboardingRoute.tsx (novo)
│   └── layouts/
│       ├── SuperAdminLayout.tsx (renomear de AdminLayout)
│       ├── OrgLayout.tsx (novo)
│       └── AccountLayout.tsx (extrair de AppLayout)
├── pages/
│   ├── onboarding/
│   │   ├── CreateOrgPage.tsx
│   │   └── PendingApprovalPage.tsx
│   ├── superadmin/ (renomear de admin/)
│   │   └── ...
│   ├── org/ (novo)
│   │   └── ...
│   └── account/ (extrair de app/)
│       └── ...
└── hooks/
    ├── useOrgAccess.ts (novo)
    └── useAccountAccess.ts (novo)
```

---

## Arquivos a Remover/Deprecar

```
src/pages/admin/ → migrar para src/pages/superadmin/
src/pages/app/ → migrar para src/pages/org/ e src/pages/account/
src/pages/auth/PendingPage.tsx → migrar para onboarding
src/pages/auth/BlockedPage.tsx → manter ou migrar
```

---

## Validações Finais

- [ ] Slug único e limpo
- [ ] Onboarding funcional end-to-end
- [ ] Super Admin vê tudo
- [ ] Org Admin vê todas as contas da org
- [ ] Usuário comum só vê contas em account_members
- [ ] Convites criam registros corretos
- [ ] RLS bloqueia acesso indevido
- [ ] Redirects funcionam conforme lógica
- [ ] Zero vazamento de dados entre contas

---

## Próximo Passo

Quando este plano for aprovado, implementação começará na ordem:
1. Migration SQL (schema + funções)
2. Rotas e layouts básicos
3. Fluxo de onboarding
4. Migração incremental das páginas

**Aguardando aprovação para iniciar implementação.**
