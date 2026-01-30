-- Função para aprovar usuário (apenas Super Admin)
CREATE OR REPLACE FUNCTION public.approve_user(target_auth_user_id uuid)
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
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuário não encontrado';
  END IF;
  
  RETURN jsonb_build_object('success', true, 'auth_user_id', target_auth_user_id);
END;
$$;

-- Função para bloquear usuário (apenas Super Admin)
CREATE OR REPLACE FUNCTION public.block_user(target_auth_user_id uuid)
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
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuário não encontrado';
  END IF;
  
  RETURN jsonb_build_object('success', true, 'auth_user_id', target_auth_user_id);
END;
$$;

-- Função para aceitar convite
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
  
  -- Criar org_member
  INSERT INTO org_members (org_id, user_id, role, is_active)
  VALUES (v_invitation.org_id, v_app_user_id, v_invitation.role, true)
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
  
  RETURN jsonb_build_object(
    'success', true, 
    'org_id', v_invitation.org_id,
    'org_name', (SELECT name FROM organizations WHERE id = v_invitation.org_id)
  );
END;
$$;

-- Função para obter informações do convite (pública, para exibir antes de aceitar)
CREATE OR REPLACE FUNCTION public.get_invitation_info(invite_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invitation RECORD;
  v_org_name text;
  v_inviter_name text;
BEGIN
  -- Buscar convite
  SELECT i.*, o.name as org_name, au.name as inviter_name
  INTO v_invitation
  FROM invitations i
  JOIN organizations o ON o.id = i.org_id
  LEFT JOIN app_users au ON au.auth_user_id = i.invited_by
  WHERE i.token = invite_token;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Convite não encontrado');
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
    'expires_at', v_invitation.expires_at
  );
END;
$$;