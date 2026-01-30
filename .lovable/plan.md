
# Plano de Conclusão da Implementação Multi-Tenant SaaS

## Resumo da Análise

Após revisar o plano completo (`.lovable/plan.md`) e o código implementado, identifiquei as lacunas críticas que impedem o funcionamento correto do sistema. Organizei os itens em ordem de prioridade.

---

## Problemas Identificados

### 1. Aprovação de Usuários (user_access)
**Status**: NÃO IMPLEMENTADO

A página `SuperAdminUsersPage.tsx` exibe os usuários e seus status (pendente/aprovado/bloqueado), mas:
- Não há botão de ação para aprovar/bloquear usuários
- Não existe função RPC `approve_user()` no banco
- A única função existente é `approve_organization()` que aprova a ORG e o owner

**Solução**:
- Criar função RPC `approve_user(auth_user_id uuid)`
- Criar função RPC `block_user(auth_user_id uuid)`
- Adicionar dropdown menu na tabela de usuários com opções Aprovar/Bloquear

---

### 2. Super Admin Acessar Organizações
**Status**: PARCIALMENTE IMPLEMENTADO

O Super Admin pode ver a lista de organizações em `/superadmin/orgs`, mas:
- Não há forma de "entrar" em uma organização para ver suas contas
- Não existe navegação contextual para que o Super Admin visualize como org_admin

**Solução**:
- Adicionar ação "Ver contas" na lista de organizações que redireciona para `/superadmin/orgs/:orgId/accounts`
- Criar página `SuperAdminOrgAccountsPage.tsx` que mostra todas as contas de uma org específica
- Adicionar rota `/superadmin/orgs/:orgId/accounts`
- Permitir navegação direta para conta clicando nela

---

### 3. Sistema de Convites
**Status**: PARCIALMENTE IMPLEMENTADO

O formulário de criação de convite existe em `OrgInvitesPage.tsx`, mas:
- Não há geração de token único para o convite
- Não existe página pública para aceitar convite (`/invite/:token`)
- Não há lógica de aceite que cria `org_members` e `account_members`
- A tabela `invitations` tem coluna `token` mas não está sendo preenchida
- O campo `invited_by` não está sendo preenchido

**Solução**:
- Modificar inserção de convite para gerar token único e preencher `invited_by`
- Criar página pública `/invite/:token` para aceitar convite
- Criar função RPC `accept_invitation(token text)` que:
  - Valida token e expiração
  - Cria registro em `org_members`
  - Cria registros em `account_members` se `account_roles` estiver preenchido
  - Atualiza `invite_status` para 'accepted'

---

### 4. Criação de Contas (ecommerce_accounts)
**Status**: NÃO IMPLEMENTADO

O botão "Nova Conta" existe em `OrgAccountsPage.tsx` mas:
- Não abre nenhum dialog/modal
- Não há formulário de criação de conta
- Não há lógica para criar conta e vincular org_id

**Solução**:
- Criar `CreateAccountDialog` com campos: nome, plataforma, segmento, timezone, moeda
- Implementar mutação para inserir em `ecommerce_accounts`
- Auto-adicionar o criador em `account_members` como `account_admin`

---

### 5. Membros de Conta
**Status**: NÃO IMPLEMENTADO

A rota `/account/:accountId/members` existe mas redireciona para `SettingsPage`:
- Não há página dedicada de gestão de membros da conta
- Não há forma de atribuir membros da org a uma conta
- Não há convite direto para conta

**Solução**:
- Criar `AccountMembersPage.tsx` com:
  - Lista de membros atuais da conta
  - Botão para adicionar membro (seletor de usuários da org)
  - Opção de convidar por email (cria org_member + account_member)
  - Gerenciamento de papéis

---

### 6. Navegação Super Admin para Conta
**Status**: NÃO IMPLEMENTADO

Não há forma do Super Admin navegar diretamente para uma conta específica de qualquer organização.

**Solução**:
- Na página `/superadmin/accounts`, cada conta deve ser clicável
- Clicar leva para `/account/:id/overview` (já funciona via RLS com `is_superadmin()`)

---

## Itens do Plano Ainda Não Implementados

| Item do Plano | Status | Prioridade |
|---------------|--------|------------|
| Fase 7.1: Convite para Org | Parcial (falta token/aceite) | Alta |
| Fase 7.2: Atribuição Org → Conta | Não implementado | Alta |
| Fase 7.3: Convite Direto para Conta | Não implementado | Média |
| Fase 9.3: OrgAccountMembersPage | Não implementado | Média |
| Fase 9.4: AccountMembersPage | Não implementado | Alta |
| SuperAdminCortexPage | Placeholder | Baixa |
| SuperAdminAuditPage | Placeholder | Baixa |
| Feature Flags | Placeholder | Baixa |
| Validação final de RLS | Não verificado | Alta |

---

## Plano de Implementação

### Etapa 1: Aprovação de Usuários (Crítico)

1. **Criar funções RPC no banco**:
```sql
CREATE OR REPLACE FUNCTION approve_user(target_auth_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT is_superadmin() THEN
    RAISE EXCEPTION 'Apenas Super Admin pode aprovar usuários';
  END IF;
  
  UPDATE user_access 
  SET status = 'approved', 
      approved_at = now(), 
      approved_by = auth.uid()
  WHERE auth_user_id = target_auth_user_id;
  
  RETURN jsonb_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION block_user(target_auth_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT is_superadmin() THEN
    RAISE EXCEPTION 'Apenas Super Admin pode bloquear usuários';
  END IF;
  
  UPDATE user_access 
  SET status = 'blocked'
  WHERE auth_user_id = target_auth_user_id;
  
  RETURN jsonb_build_object('success', true);
END;
$$;
```

2. **Atualizar SuperAdminUsersPage.tsx**:
   - Adicionar DropdownMenu com ações Aprovar/Bloquear
   - Chamar RPCs correspondentes
   - Atualizar lista após ação

---

### Etapa 2: Super Admin Acessar Organizações (Crítico)

1. **Criar SuperAdminOrgAccountsPage.tsx**:
   - Recebe `orgId` da URL
   - Mostra todas as contas dessa org
   - Permite clicar para navegar à conta

2. **Atualizar SuperAdminOrgsPage.tsx**:
   - Adicionar ação "Ver Contas" no dropdown
   - Link para `/superadmin/orgs/:orgId/accounts`

3. **Atualizar SuperAdminAccountsPage.tsx**:
   - Tornar cada linha da tabela clicável
   - Clicar navega para `/account/:id/overview`

4. **Atualizar App.tsx**:
   - Adicionar rota `/superadmin/orgs/:orgId/accounts`

---

### Etapa 3: Sistema de Convites Completo (Crítico)

1. **Criar função RPC accept_invitation**:
```sql
CREATE OR REPLACE FUNCTION accept_invitation(invite_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invitation RECORD;
  v_app_user_id uuid;
BEGIN
  -- Buscar convite
  SELECT * INTO v_invitation 
  FROM invitations 
  WHERE token = invite_token 
    AND invite_status = 'pending'
    AND (expires_at IS NULL OR expires_at > now());
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Convite inválido ou expirado';
  END IF;
  
  -- Obter app_user_id do usuário logado
  SELECT id INTO v_app_user_id 
  FROM app_users 
  WHERE auth_user_id = auth.uid();
  
  IF v_app_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não encontrado';
  END IF;
  
  -- Criar org_member
  INSERT INTO org_members (org_id, user_id, role, is_active)
  VALUES (v_invitation.org_id, v_app_user_id, v_invitation.role, true)
  ON CONFLICT DO NOTHING;
  
  -- Criar account_members se houver
  IF v_invitation.account_roles IS NOT NULL AND 
     jsonb_typeof(v_invitation.account_roles) = 'object' THEN
    INSERT INTO account_members (account_id, user_id, role, is_active)
    SELECT 
      (key)::uuid, 
      v_app_user_id, 
      (value::text)::account_role, 
      true
    FROM jsonb_each_text(v_invitation.account_roles)
    ON CONFLICT DO NOTHING;
  END IF;
  
  -- Atualizar convite
  UPDATE invitations 
  SET invite_status = 'accepted' 
  WHERE id = v_invitation.id;
  
  RETURN jsonb_build_object(
    'success', true, 
    'org_id', v_invitation.org_id
  );
END;
$$;
```

2. **Atualizar OrgInvitesPage.tsx**:
   - Gerar token único (uuid) ao criar convite
   - Preencher `invited_by` com `auth.uid()`

3. **Criar AcceptInvitePage.tsx**:
   - Rota pública: `/invite/:token`
   - Se logado: chama `accept_invitation` e redireciona
   - Se não logado: mostra info do convite e botões Login/Signup

---

### Etapa 4: Criação de Contas

1. **Criar CreateAccountDialog.tsx**:
   - Form com: nome, plataforma, segmento, timezone, moeda
   - Usa selects com opções de `ECOMMERCE_PLATFORMS` e `ECOMMERCE_SEGMENTS`

2. **Atualizar OrgAccountsPage.tsx**:
   - Importar e usar CreateAccountDialog
   - Ao criar conta, também adicionar criador em `account_members`

---

### Etapa 5: Membros de Conta

1. **Criar AccountMembersPage.tsx**:
   - Lista membros atuais da conta
   - Dialog para adicionar membro (da org)
   - Dialog para convidar por email

2. **Atualizar App.tsx**:
   - Rota `/account/:accountId/members` → AccountMembersPage

---

## Resumo Técnico

| Arquivo | Ação | Descrição |
|---------|------|-----------|
| Migration SQL | Criar | Funções `approve_user`, `block_user`, `accept_invitation` |
| SuperAdminUsersPage.tsx | Editar | Adicionar ações aprovar/bloquear |
| SuperAdminOrgsPage.tsx | Editar | Adicionar ação "Ver Contas" |
| SuperAdminAccountsPage.tsx | Editar | Tornar contas clicáveis |
| SuperAdminOrgAccountsPage.tsx | Criar | Listar contas de uma org |
| OrgInvitesPage.tsx | Editar | Gerar token, preencher invited_by |
| AcceptInvitePage.tsx | Criar | Aceitar convite via token |
| CreateAccountDialog.tsx | Criar | Form de criação de conta |
| OrgAccountsPage.tsx | Editar | Integrar CreateAccountDialog |
| AccountMembersPage.tsx | Criar | Gestão de membros da conta |
| App.tsx | Editar | Novas rotas |

---

## Ordem de Execução Recomendada

1. **Migration SQL** - Criar todas as funções RPC necessárias
2. **SuperAdminUsersPage** - Habilitar aprovação de usuários
3. **SuperAdminOrgsPage + SuperAdminOrgAccountsPage** - Navegação para contas
4. **OrgInvitesPage + AcceptInvitePage** - Fluxo completo de convites
5. **CreateAccountDialog + OrgAccountsPage** - Criação de contas
6. **AccountMembersPage** - Gestão de membros

