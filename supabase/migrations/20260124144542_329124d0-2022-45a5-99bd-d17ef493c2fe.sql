-- =============================================
-- REBUILD v3: Multi-tenant com escopo ORG + ACCOUNT
-- =============================================

-- 0. Dropar policies que dependem de get_org_role primeiro
-- =============================================

DROP POLICY IF EXISTS "Owners can update orgs" ON public.organizations;
DROP POLICY IF EXISTS "Admins can manage org members" ON public.org_members;
DROP POLICY IF EXISTS "Org admins can manage accounts" ON public.ecommerce_accounts;
DROP POLICY IF EXISTS "Org admins can read invitations" ON public.invitations;
DROP POLICY IF EXISTS "Org admins can manage invitations" ON public.invitations;

-- Agora dropar a função
DROP FUNCTION IF EXISTS public.get_org_role(UUID);

-- 1. Criar novos enums (IF NOT EXISTS)
-- =============================================

DO $$ BEGIN
  CREATE TYPE public.org_role AS ENUM ('org_owner', 'org_admin', 'org_member', 'org_viewer');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.account_role AS ENUM ('account_admin', 'account_member', 'account_viewer');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.invitation_status AS ENUM ('pending', 'accepted', 'revoked', 'expired');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. Criar tabela account_members
-- =============================================

CREATE TABLE IF NOT EXISTS public.account_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL,
  user_id UUID NOT NULL,
  role account_role NOT NULL DEFAULT 'account_member',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(account_id, user_id)
);

ALTER TABLE public.account_members ENABLE ROW LEVEL SECURITY;

-- 3. Migrar org_members.role para novo enum
-- =============================================

DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'org_members' AND column_name = 'role' AND udt_name = 'user_role') THEN
    ALTER TABLE public.org_members ADD COLUMN new_role org_role;
    
    UPDATE public.org_members SET new_role = 
      CASE role::text
        WHEN 'owner' THEN 'org_owner'::org_role
        WHEN 'admin' THEN 'org_admin'::org_role
        WHEN 'member' THEN 'org_member'::org_role
        WHEN 'viewer' THEN 'org_viewer'::org_role
        ELSE 'org_member'::org_role
      END;
    
    ALTER TABLE public.org_members DROP COLUMN role;
    ALTER TABLE public.org_members RENAME COLUMN new_role TO role;
    ALTER TABLE public.org_members ALTER COLUMN role SET NOT NULL;
    ALTER TABLE public.org_members ALTER COLUMN role SET DEFAULT 'org_member';
  END IF;
END $$;

-- 4. Atualizar tabela invitations
-- =============================================

ALTER TABLE public.invitations 
  ADD COLUMN IF NOT EXISTS account_roles JSONB DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS invite_status invitation_status DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS invited_by UUID;

DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'invitations' AND column_name = 'role' AND udt_name = 'user_role') THEN
    ALTER TABLE public.invitations ADD COLUMN new_role org_role;
    UPDATE public.invitations SET new_role = 
      CASE role::text
        WHEN 'owner' THEN 'org_owner'::org_role
        WHEN 'admin' THEN 'org_admin'::org_role
        WHEN 'member' THEN 'org_member'::org_role
        WHEN 'viewer' THEN 'org_viewer'::org_role
        ELSE 'org_member'::org_role
      END;
    ALTER TABLE public.invitations DROP COLUMN role;
    ALTER TABLE public.invitations RENAME COLUMN new_role TO role;
    ALTER TABLE public.invitations ALTER COLUMN role SET NOT NULL;
    ALTER TABLE public.invitations ALTER COLUMN role SET DEFAULT 'org_member';
  END IF;
END $$;

-- 5. Popular account_members com dados iniciais
-- =============================================

INSERT INTO public.account_members (account_id, user_id, role)
SELECT ea.id, om.user_id, 'account_admin'::account_role
FROM public.ecommerce_accounts ea
JOIN public.org_members om ON om.org_id = ea.org_id
WHERE om.role IN ('org_owner', 'org_admin') AND om.is_active = true
ON CONFLICT (account_id, user_id) DO NOTHING;

-- 6. Criar funções de segurança
-- =============================================

CREATE OR REPLACE FUNCTION public.is_account_member(_account_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.account_members am
    JOIN public.app_users au ON au.id = am.user_id
    WHERE am.account_id = _account_id
    AND au.auth_user_id = auth.uid()
    AND am.is_active = true
  )
$$;

CREATE OR REPLACE FUNCTION public.get_account_role(_account_id UUID)
RETURNS account_role
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT am.role FROM public.account_members am
  JOIN public.app_users au ON au.id = am.user_id
  WHERE am.account_id = _account_id
  AND au.auth_user_id = auth.uid()
  AND am.is_active = true
$$;

CREATE OR REPLACE FUNCTION public.get_org_role(_org_id UUID)
RETURNS org_role
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT om.role FROM public.org_members om
  JOIN public.app_users au ON au.id = om.user_id
  WHERE om.org_id = _org_id
  AND au.auth_user_id = auth.uid()
  AND om.is_active = true
$$;

CREATE OR REPLACE FUNCTION public.can_access_account(_account_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT 
    public.is_superadmin() 
    OR (
      EXISTS (
        SELECT 1 FROM public.ecommerce_accounts ea
        WHERE ea.id = _account_id
        AND public.is_org_member(ea.org_id)
      )
      AND 
      public.is_account_member(_account_id)
    )
$$;

-- 7. Recriar policies dropadas + novas
-- =============================================

-- Organizations
CREATE POLICY "Owners can update orgs"
ON public.organizations FOR UPDATE
USING (
  public.get_org_role(id) = 'org_owner'
  OR public.is_superadmin()
);

-- Org members
CREATE POLICY "Admins can manage org members"
ON public.org_members FOR ALL
USING (
  public.get_org_role(org_id) IN ('org_owner', 'org_admin')
  OR public.is_superadmin()
);

-- Ecommerce accounts
CREATE POLICY "Org admins can manage accounts"
ON public.ecommerce_accounts FOR ALL
USING (
  public.get_org_role(org_id) IN ('org_owner', 'org_admin')
  OR public.is_superadmin()
);

-- Invitations
CREATE POLICY "Org admins can manage invitations"
ON public.invitations FOR ALL
USING (
  public.get_org_role(org_id) IN ('org_owner', 'org_admin')
  OR public.is_superadmin()
);

CREATE POLICY "Org admins can read invitations"
ON public.invitations FOR SELECT
USING (
  public.get_org_role(org_id) IN ('org_owner', 'org_admin')
  OR public.is_superadmin()
);

-- Account members
DROP POLICY IF EXISTS "Org members can read account members" ON public.account_members;
CREATE POLICY "Org members can read account members" 
ON public.account_members FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.ecommerce_accounts ea
    WHERE ea.id = account_id
    AND public.is_org_member(ea.org_id)
  )
  OR public.is_superadmin()
);

DROP POLICY IF EXISTS "Admins can manage account members" ON public.account_members;
CREATE POLICY "Admins can manage account members"
ON public.account_members FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.ecommerce_accounts ea
    WHERE ea.id = account_id
    AND public.get_org_role(ea.org_id) IN ('org_owner', 'org_admin')
  )
  OR public.get_account_role(account_id) = 'account_admin'
  OR public.is_superadmin()
);