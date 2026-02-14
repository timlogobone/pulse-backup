
-- RPC for account admins to create account-scoped invitations
CREATE OR REPLACE FUNCTION public.create_account_invite(
  _account_id uuid,
  _email text DEFAULT NULL,
  _role account_role DEFAULT 'account_member',
  _permissions jsonb DEFAULT '{}'::jsonb,
  _max_uses integer DEFAULT 1
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_auth_user_id uuid;
  v_org_id uuid;
  v_token text;
  v_invite_id uuid;
  v_expires_at timestamptz;
BEGIN
  v_auth_user_id := auth.uid();
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;

  -- Get org_id from account
  SELECT org_id INTO v_org_id FROM ecommerce_accounts WHERE id = _account_id;
  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'Conta não encontrada';
  END IF;

  -- Check permission: must be account_admin, org_admin, or superadmin
  IF NOT (
    is_superadmin() OR 
    is_org_admin(v_org_id) OR 
    (SELECT role FROM account_members am JOIN app_users au ON au.id = am.user_id 
     WHERE am.account_id = _account_id AND au.auth_user_id = v_auth_user_id AND am.is_active = true) = 'account_admin'
  ) THEN
    RAISE EXCEPTION 'Sem permissão para criar convites nesta conta';
  END IF;

  v_token := encode(gen_random_bytes(32), 'hex');
  v_expires_at := now() + interval '14 days';

  INSERT INTO invitations (
    email, org_id, role, invite_scope, target_account_id, 
    account_roles, token, invited_by, expires_at, max_uses, uses_count
  )
  VALUES (
    CASE WHEN _email IS NOT NULL AND _email != '' THEN lower(trim(_email)) ELSE NULL END,
    v_org_id, 
    'org_member',  -- minimal org role for account-scoped invites
    'account',
    _account_id,
    jsonb_build_object(_account_id::text, _role::text),
    v_token,
    v_auth_user_id, 
    v_expires_at, 
    _max_uses, 
    0
  );

  SELECT id INTO v_invite_id FROM invitations WHERE token = v_token;

  RETURN jsonb_build_object(
    'success', true,
    'invite_id', v_invite_id,
    'token', v_token,
    'expires_at', v_expires_at
  );
END;
$$;
