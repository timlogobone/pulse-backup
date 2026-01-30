-- =============================================
-- FASE 1: Fundação Multi-ICP + Convites Híbridos + Usage Tracking
-- =============================================

-- 1. ENUM para tipo de organização
CREATE TYPE public.org_type AS ENUM ('agency', 'brand');

-- 2. Adicionar org_type à tabela organizations
ALTER TABLE public.organizations 
ADD COLUMN org_type public.org_type NOT NULL DEFAULT 'brand';

-- 3. ENUM para escopo de convite
CREATE TYPE public.invite_scope AS ENUM ('org', 'account');

-- 4. Adicionar invite_scope à tabela invitations
ALTER TABLE public.invitations 
ADD COLUMN invite_scope public.invite_scope NOT NULL DEFAULT 'org',
ADD COLUMN target_account_id uuid REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE;

-- 5. Tabela de tracking de uso por organização
CREATE TABLE public.org_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  month integer NOT NULL,
  year integer NOT NULL,
  active_accounts integer NOT NULL DEFAULT 0,
  total_seats integer NOT NULL DEFAULT 0,
  org_members_count integer NOT NULL DEFAULT 0,
  account_members_count integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(org_id, year, month)
);

-- 6. Enable RLS on org_usage
ALTER TABLE public.org_usage ENABLE ROW LEVEL SECURITY;

-- 7. RLS Policies para org_usage
CREATE POLICY "Org admins can view usage"
ON public.org_usage FOR SELECT
USING (is_org_admin(org_id) OR is_superadmin());

CREATE POLICY "Superadmin can manage usage"
ON public.org_usage FOR ALL
USING (is_superadmin());

-- 8. Função para atualizar usage mensalmente
CREATE OR REPLACE FUNCTION public.update_org_usage(_org_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_month integer;
  v_year integer;
  v_active_accounts integer;
  v_org_members integer;
  v_account_members integer;
BEGIN
  v_month := EXTRACT(MONTH FROM now());
  v_year := EXTRACT(YEAR FROM now());
  
  -- Contar contas ativas
  SELECT COUNT(*) INTO v_active_accounts
  FROM ecommerce_accounts
  WHERE org_id = _org_id AND is_active = true;
  
  -- Contar membros da org
  SELECT COUNT(*) INTO v_org_members
  FROM org_members
  WHERE org_id = _org_id AND is_active = true;
  
  -- Contar membros de contas (únicos)
  SELECT COUNT(DISTINCT am.user_id) INTO v_account_members
  FROM account_members am
  JOIN ecommerce_accounts ea ON ea.id = am.account_id
  WHERE ea.org_id = _org_id AND am.is_active = true;
  
  -- Upsert usage
  INSERT INTO org_usage (org_id, month, year, active_accounts, org_members_count, account_members_count, total_seats)
  VALUES (_org_id, v_month, v_year, v_active_accounts, v_org_members, v_account_members, v_org_members)
  ON CONFLICT (org_id, year, month)
  DO UPDATE SET
    active_accounts = EXCLUDED.active_accounts,
    org_members_count = EXCLUDED.org_members_count,
    account_members_count = EXCLUDED.account_members_count,
    total_seats = EXCLUDED.org_members_count,
    updated_at = now();
END;
$$;

-- 9. Atualizar accept_invitation para suportar invite_scope = 'account'
CREATE OR REPLACE FUNCTION public.accept_invitation(invite_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invitation RECORD;
  v_app_user_id uuid;
  v_auth_user_id uuid;
  v_org_id uuid;
BEGIN
  v_auth_user_id := auth.uid();
  
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;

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
  WHERE auth_user_id = v_auth_user_id;
  
  IF v_app_user_id IS NULL THEN
    RAISE EXCEPTION 'Perfil de usuário não encontrado';
  END IF;
  
  v_org_id := v_invitation.org_id;
  
  -- Se invite_scope = 'account', precisa adicionar como org_member primeiro
  IF v_invitation.invite_scope = 'account' THEN
    -- Auto-criar org_member com role mínima
    INSERT INTO org_members (org_id, user_id, role, is_active)
    VALUES (v_org_id, v_app_user_id, 'org_member', true)
    ON CONFLICT DO NOTHING;
    
    -- Adicionar diretamente à conta target
    IF v_invitation.target_account_id IS NOT NULL THEN
      INSERT INTO account_members (account_id, user_id, role, is_active)
      VALUES (v_invitation.target_account_id, v_app_user_id, v_invitation.role::text::account_role, true)
      ON CONFLICT DO NOTHING;
    END IF;
  ELSE
    -- Fluxo original: org invite
    INSERT INTO org_members (org_id, user_id, role, is_active)
    VALUES (v_org_id, v_app_user_id, v_invitation.role, true)
    ON CONFLICT DO NOTHING;
    
    -- Criar account_members se houver roles definidas
    IF v_invitation.account_roles IS NOT NULL AND 
       jsonb_typeof(v_invitation.account_roles) = 'object' AND
       v_invitation.account_roles != '{}'::jsonb THEN
      INSERT INTO account_members (account_id, user_id, role, is_active)
      SELECT 
        (key)::uuid, 
        v_app_user_id, 
        (value::text)::account_role, 
        true
      FROM jsonb_each_text(v_invitation.account_roles)
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;
  
  -- Atualizar convite como aceito
  UPDATE invitations 
  SET invite_status = 'accepted' 
  WHERE id = v_invitation.id;
  
  -- Aprovar user_access se ainda estiver pendente
  UPDATE user_access
  SET status = 'approved',
      approved_at = now()
  WHERE auth_user_id = v_auth_user_id
    AND status = 'pending';
  
  -- Atualizar usage da org
  PERFORM update_org_usage(v_org_id);
  
  RETURN jsonb_build_object(
    'success', true, 
    'org_id', v_org_id,
    'org_name', (SELECT name FROM organizations WHERE id = v_org_id),
    'invite_scope', v_invitation.invite_scope
  );
END;
$$;

-- 10. Atualizar create_organization para aceitar org_type
CREATE OR REPLACE FUNCTION public.create_organization(org_name text, custom_slug text DEFAULT NULL, p_org_type org_type DEFAULT 'brand')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_org_id uuid;
  final_slug text;
  v_app_user_id uuid;
  v_auth_user_id uuid;
BEGIN
  -- Obter auth user id
  v_auth_user_id := auth.uid();
  
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;
  
  -- Obter app_user_id
  SELECT id INTO v_app_user_id FROM app_users WHERE auth_user_id = v_auth_user_id;
  
  IF v_app_user_id IS NULL THEN
    RAISE EXCEPTION 'Perfil de usuário não encontrado';
  END IF;
  
  -- Verificar se usuário já é owner de alguma org
  IF EXISTS (
    SELECT 1 FROM org_members om 
    WHERE om.user_id = v_app_user_id AND om.role = 'org_owner'
  ) THEN
    RAISE EXCEPTION 'Usuário já é proprietário de uma organização';
  END IF;
  
  -- Gerar ou validar slug
  IF custom_slug IS NOT NULL AND custom_slug != '' THEN
    final_slug := normalize_slug(custom_slug);
    IF EXISTS (SELECT 1 FROM organizations WHERE slug = final_slug) THEN
      RAISE EXCEPTION 'Slug já está em uso';
    END IF;
  ELSE
    final_slug := generate_unique_slug(org_name);
  END IF;
  
  -- Criar organização com org_type
  INSERT INTO organizations (name, slug, status, owner_auth_user_id, org_type)
  VALUES (org_name, final_slug, 'pending', v_auth_user_id, p_org_type)
  RETURNING id INTO new_org_id;
  
  -- Adicionar usuário como org_owner
  INSERT INTO org_members (org_id, user_id, role, is_active)
  VALUES (new_org_id, v_app_user_id, 'org_owner', true);
  
  RETURN jsonb_build_object(
    'success', true,
    'org_id', new_org_id,
    'slug', final_slug,
    'status', 'pending',
    'org_type', p_org_type
  );
END;
$$;

-- 11. Função helper para verificar org_type
CREATE OR REPLACE FUNCTION public.get_org_type(_org_id uuid)
RETURNS org_type
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT org_type FROM public.organizations WHERE id = _org_id
$$;