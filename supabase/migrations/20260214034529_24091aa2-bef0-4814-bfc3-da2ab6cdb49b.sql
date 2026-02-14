
-- Add reusable link support to invitations table
ALTER TABLE public.invitations 
  ADD COLUMN IF NOT EXISTS max_uses integer DEFAULT 1,
  ADD COLUMN IF NOT EXISTS uses_count integer DEFAULT 0;

-- Make email nullable for link-only invites
ALTER TABLE public.invitations ALTER COLUMN email DROP NOT NULL;

-- Create secure RPC for org-level invite creation
CREATE OR REPLACE FUNCTION public.create_org_invite(
  _org_id uuid,
  _role org_role DEFAULT 'org_member',
  _email text DEFAULT NULL,
  _account_roles jsonb DEFAULT '{}'::jsonb,
  _max_uses integer DEFAULT 1
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_app_user_id uuid;
  v_auth_user_id uuid;
  v_token text;
  v_invite_id uuid;
  v_expires_at timestamptz;
BEGIN
  v_auth_user_id := auth.uid();
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;

  -- Check permission: must be org_owner, org_admin, or superadmin
  IF NOT (is_org_admin(_org_id) OR is_superadmin()) THEN
    RAISE EXCEPTION 'Sem permissão para criar convites nesta organização';
  END IF;

  SELECT id INTO v_app_user_id FROM app_users WHERE auth_user_id = v_auth_user_id;
  IF v_app_user_id IS NULL THEN
    RAISE EXCEPTION 'Perfil de usuário não encontrado';
  END IF;

  v_token := encode(gen_random_bytes(32), 'hex');
  v_expires_at := now() + interval '14 days';

  INSERT INTO invitations (
    email, org_id, role, account_roles, token, 
    invited_by, expires_at, max_uses, uses_count, invite_scope
  )
  VALUES (
    CASE WHEN _email IS NOT NULL AND _email != '' THEN lower(trim(_email)) ELSE NULL END,
    _org_id, _role, _account_roles, v_token,
    v_auth_user_id, v_expires_at, _max_uses, 0, 'org'
  )
  RETURNING id INTO v_invite_id;

  RETURN jsonb_build_object(
    'success', true,
    'invite_id', v_invite_id,
    'token', v_token,
    'expires_at', v_expires_at
  );
END;
$$;

-- Update accept_invitation to handle reusable links and optional email
CREATE OR REPLACE FUNCTION public.accept_invitation(invite_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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

  -- Fetch invite: for reusable links check uses_count < max_uses instead of status
  SELECT * INTO v_invitation 
  FROM invitations 
  WHERE token = invite_token 
    AND invite_status = 'pending'
    AND (expires_at IS NULL OR expires_at > now())
    AND (max_uses IS NULL OR uses_count < max_uses);
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Convite inválido, expirado ou já atingiu o limite de usos';
  END IF;

  -- If invite has email restriction, verify it matches
  IF v_invitation.email IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM app_users WHERE auth_user_id = v_auth_user_id AND email = v_invitation.email
    ) THEN
      RAISE EXCEPTION 'Este convite é destinado a outro email';
    END IF;
  END IF;
  
  SELECT id INTO v_app_user_id 
  FROM app_users 
  WHERE auth_user_id = v_auth_user_id;
  
  IF v_app_user_id IS NULL THEN
    RAISE EXCEPTION 'Perfil de usuário não encontrado';
  END IF;

  -- Check if user is already a member of this org
  IF EXISTS (
    SELECT 1 FROM org_members WHERE org_id = v_invitation.org_id AND user_id = v_app_user_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Você já é membro desta organização';
  END IF;
  
  v_org_id := v_invitation.org_id;
  
  IF v_invitation.invite_scope = 'account' THEN
    INSERT INTO org_members (org_id, user_id, role, is_active)
    VALUES (v_org_id, v_app_user_id, 'org_member', true)
    ON CONFLICT DO NOTHING;
    
    IF v_invitation.target_account_id IS NOT NULL THEN
      INSERT INTO account_members (account_id, user_id, role, is_active)
      VALUES (v_invitation.target_account_id, v_app_user_id, v_invitation.role::text::account_role, true)
      ON CONFLICT DO NOTHING;
    END IF;
  ELSE
    INSERT INTO org_members (org_id, user_id, role, is_active)
    VALUES (v_org_id, v_app_user_id, v_invitation.role, true)
    ON CONFLICT DO NOTHING;
    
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
  
  -- Increment uses_count
  UPDATE invitations 
  SET uses_count = uses_count + 1,
      invite_status = CASE 
        WHEN max_uses IS NOT NULL AND uses_count + 1 >= max_uses THEN 'accepted'::invitation_status
        ELSE invite_status 
      END
  WHERE id = v_invitation.id;
  
  -- Auto-approve user access if pending
  UPDATE user_access
  SET status = 'approved', approved_at = now()
  WHERE auth_user_id = v_auth_user_id AND status = 'pending';
  
  PERFORM update_org_usage(v_org_id);
  
  RETURN jsonb_build_object(
    'success', true, 
    'org_id', v_org_id,
    'org_name', (SELECT name FROM organizations WHERE id = v_org_id),
    'invite_scope', v_invitation.invite_scope
  );
END;
$$;

-- Update get_invitation_info to handle reusable links
CREATE OR REPLACE FUNCTION public.get_invitation_info(invite_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_invitation RECORD;
BEGIN
  SELECT i.*, o.name as org_name, au.name as inviter_name, ea.name as account_name
  INTO v_invitation
  FROM invitations i
  JOIN organizations o ON o.id = i.org_id
  LEFT JOIN app_users au ON au.auth_user_id = i.invited_by
  LEFT JOIN ecommerce_accounts ea ON ea.id = i.target_account_id
  WHERE i.token = invite_token;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Convite não encontrado');
  END IF;
  
  -- For reusable links, check uses_count instead of just status
  IF v_invitation.max_uses IS NOT NULL AND v_invitation.uses_count >= v_invitation.max_uses THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Convite atingiu o limite de usos');
  END IF;

  IF v_invitation.invite_status != 'pending' THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Convite já foi utilizado');
  END IF;
  
  IF v_invitation.expires_at IS NOT NULL AND v_invitation.expires_at < now() THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Convite expirado');
  END IF;
  
  RETURN jsonb_build_object(
    'valid', true,
    'email', v_invitation.email,
    'org_name', v_invitation.org_name,
    'org_id', v_invitation.org_id,
    'role', v_invitation.role,
    'inviter_name', v_invitation.inviter_name,
    'expires_at', v_invitation.expires_at,
    'invite_scope', v_invitation.invite_scope,
    'target_account_name', v_invitation.account_name,
    'max_uses', v_invitation.max_uses,
    'uses_count', v_invitation.uses_count,
    'is_reusable', COALESCE(v_invitation.max_uses, 1) > 1
  );
END;
$$;
