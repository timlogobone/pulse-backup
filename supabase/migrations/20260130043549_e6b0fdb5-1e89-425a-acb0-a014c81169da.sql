-- Update get_invitation_info to return invite_scope and target_account_name
CREATE OR REPLACE FUNCTION public.get_invitation_info(invite_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_invitation RECORD;
  v_org_name text;
  v_inviter_name text;
  v_target_account_name text;
BEGIN
  -- Buscar convite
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
    'target_account_name', v_invitation.account_name
  );
END;
$function$;