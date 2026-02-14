CREATE OR REPLACE FUNCTION public.accept_invitation(invite_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_invitation RECORD;
  v_app_user_id uuid;
  v_auth_user_id uuid;
  v_org_id uuid;
  v_account_role account_role;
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
      SELECT 1 FROM app_users WHERE auth_user_id = v_auth_user_id AND lower(email) = lower(v_invitation.email)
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
      -- For account invites, use account_member as default role
      -- since the invitation.role is an org_role, not account_role
      v_account_role := 'account_member';
      
      INSERT INTO account_members (account_id, user_id, role, is_active)
      VALUES (v_invitation.target_account_id, v_app_user_id, v_account_role, true)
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
$function$;