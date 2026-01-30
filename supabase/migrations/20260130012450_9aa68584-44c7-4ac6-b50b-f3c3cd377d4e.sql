
-- =============================================================================
-- CORREÇÃO ESTRUTURAL DO MODELO MULTI-TENANT
-- =============================================================================
-- Objetivo: Garantir isolamento total entre contas
-- Regras:
--   - Super Admin: vê tudo
--   - org_owner/org_admin: vê todas as contas da org
--   - org_member/org_viewer: só vê contas onde é membro (account_members)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. FUNÇÃO AUXILIAR: Verifica se usuário é admin da organização
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_org_admin(_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.org_members om
    JOIN public.app_users au ON au.id = om.user_id
    WHERE om.org_id = _org_id
    AND au.auth_user_id = auth.uid()
    AND om.is_active = true
    AND om.role IN ('org_owner', 'org_admin')
  )
$$;

-- -----------------------------------------------------------------------------
-- 2. ATUALIZAR can_access_account PARA INCLUIR org_admin/org_owner
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_access_account(_account_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    -- Super Admin: acesso total
    public.is_superadmin() 
    OR 
    -- Org Owner/Admin: acesso a todas as contas da organização
    EXISTS (
      SELECT 1 FROM public.ecommerce_accounts ea
      WHERE ea.id = _account_id
      AND public.is_org_admin(ea.org_id)
    )
    OR
    -- Account Member: acesso apenas às contas onde é membro
    (
      EXISTS (
        SELECT 1 FROM public.ecommerce_accounts ea
        WHERE ea.id = _account_id
        AND public.is_org_member(ea.org_id)
      )
      AND 
      public.is_account_member(_account_id)
    )
$$;

-- -----------------------------------------------------------------------------
-- 3. FUNÇÃO: Verifica se pode VER uma conta (para listagem)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_view_account(_account_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    -- Super Admin: vê tudo
    public.is_superadmin() 
    OR 
    -- Org Owner/Admin: vê todas as contas da organização
    EXISTS (
      SELECT 1 FROM public.ecommerce_accounts ea
      WHERE ea.id = _account_id
      AND public.is_org_admin(ea.org_id)
    )
    OR
    -- Demais usuários: só vê contas onde é membro
    public.is_account_member(_account_id)
$$;

-- -----------------------------------------------------------------------------
-- 4. DROP POLÍTICAS ANTIGAS DE ecommerce_accounts
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Org members can read accounts" ON public.ecommerce_accounts;
DROP POLICY IF EXISTS "Org admins can manage accounts" ON public.ecommerce_accounts;

-- -----------------------------------------------------------------------------
-- 5. NOVAS POLÍTICAS DE ecommerce_accounts (CORRIGIDAS)
-- -----------------------------------------------------------------------------

-- SELECT: Usa a nova função can_view_account
CREATE POLICY "Users can view authorized accounts"
ON public.ecommerce_accounts
FOR SELECT
USING (public.can_view_account(id));

-- INSERT: Apenas org_owner/org_admin ou superadmin podem criar contas
CREATE POLICY "Org admins can create accounts"
ON public.ecommerce_accounts
FOR INSERT
WITH CHECK (public.is_org_admin(org_id) OR public.is_superadmin());

-- UPDATE: Apenas org_owner/org_admin ou superadmin podem atualizar contas
CREATE POLICY "Org admins can update accounts"
ON public.ecommerce_accounts
FOR UPDATE
USING (public.is_org_admin(org_id) OR public.is_superadmin());

-- DELETE: Apenas org_owner/org_admin ou superadmin podem deletar contas
CREATE POLICY "Org admins can delete accounts"
ON public.ecommerce_accounts
FOR DELETE
USING (public.is_org_admin(org_id) OR public.is_superadmin());

-- -----------------------------------------------------------------------------
-- 6. DROP POLÍTICAS ANTIGAS DE account_members
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Org members can read account members" ON public.account_members;
DROP POLICY IF EXISTS "Admins can manage account members" ON public.account_members;

-- -----------------------------------------------------------------------------
-- 7. NOVAS POLÍTICAS DE account_members (CORRIGIDAS)
-- -----------------------------------------------------------------------------

-- SELECT: Só vê membros de contas que pode visualizar
CREATE POLICY "Users can view account members of authorized accounts"
ON public.account_members
FOR SELECT
USING (
  -- Super Admin: vê tudo
  public.is_superadmin()
  OR
  -- Org Owner/Admin: vê membros de todas as contas da org
  EXISTS (
    SELECT 1 FROM public.ecommerce_accounts ea
    WHERE ea.id = account_members.account_id
    AND public.is_org_admin(ea.org_id)
  )
  OR
  -- Account Member: vê membros da própria conta
  public.is_account_member(account_id)
);

-- INSERT: Org admins ou account admins podem adicionar membros
CREATE POLICY "Admins can add account members"
ON public.account_members
FOR INSERT
WITH CHECK (
  public.is_superadmin()
  OR
  EXISTS (
    SELECT 1 FROM public.ecommerce_accounts ea
    WHERE ea.id = account_members.account_id
    AND public.is_org_admin(ea.org_id)
  )
  OR
  public.get_account_role(account_id) = 'account_admin'
);

-- UPDATE: Org admins ou account admins podem atualizar membros
CREATE POLICY "Admins can update account members"
ON public.account_members
FOR UPDATE
USING (
  public.is_superadmin()
  OR
  EXISTS (
    SELECT 1 FROM public.ecommerce_accounts ea
    WHERE ea.id = account_members.account_id
    AND public.is_org_admin(ea.org_id)
  )
  OR
  public.get_account_role(account_id) = 'account_admin'
);

-- DELETE: Org admins ou account admins podem remover membros
CREATE POLICY "Admins can delete account members"
ON public.account_members
FOR DELETE
USING (
  public.is_superadmin()
  OR
  EXISTS (
    SELECT 1 FROM public.ecommerce_accounts ea
    WHERE ea.id = account_members.account_id
    AND public.is_org_admin(ea.org_id)
  )
  OR
  public.get_account_role(account_id) = 'account_admin'
);
