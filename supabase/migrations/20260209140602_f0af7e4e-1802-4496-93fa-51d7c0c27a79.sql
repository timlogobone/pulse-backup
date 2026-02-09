
CREATE OR REPLACE FUNCTION public.create_ecommerce_account(
  _org_id UUID,
  _name TEXT,
  _platform TEXT DEFAULT NULL,
  _segment TEXT DEFAULT 'fashion',
  _timezone TEXT DEFAULT 'America/Sao_Paulo',
  _currency TEXT DEFAULT 'BRL'
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_auth_user_id uuid;
  v_app_user_id uuid;
  v_account_id uuid;
BEGIN
  v_auth_user_id := auth.uid();
  
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;

  SELECT id INTO v_app_user_id FROM app_users WHERE auth_user_id = v_auth_user_id;
  
  IF v_app_user_id IS NULL THEN
    RAISE EXCEPTION 'Perfil de usuário não encontrado';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM org_members om
    WHERE om.org_id = _org_id
    AND om.user_id = v_app_user_id
    AND om.is_active = true
    AND om.role IN ('org_owner', 'org_admin')
  ) THEN
    RAISE EXCEPTION 'Usuário não tem permissão para criar contas nesta organização';
  END IF;

  INSERT INTO ecommerce_accounts (org_id, name, platform, segment, timezone, currency)
  VALUES (_org_id, _name, _platform, _segment, _timezone, _currency)
  RETURNING id INTO v_account_id;

  INSERT INTO account_members (account_id, user_id, role, is_active)
  VALUES (v_account_id, v_app_user_id, 'account_admin', true);

  PERFORM update_org_usage(_org_id);

  RETURN jsonb_build_object(
    'success', true,
    'account_id', v_account_id,
    'name', _name
  );
END;
$$;
