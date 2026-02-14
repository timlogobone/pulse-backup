
-- RPC to get pending invites for a given email (SECURITY DEFINER to bypass RLS on invitations)
CREATE OR REPLACE FUNCTION public.get_pending_invites_for_email(user_email text)
RETURNS TABLE(token text, org_name text, invite_scope invite_scope)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT i.token, o.name as org_name, i.invite_scope
  FROM invitations i
  JOIN organizations o ON o.id = i.org_id
  WHERE lower(i.email) = lower(user_email)
    AND i.invite_status = 'pending'
    AND (i.expires_at IS NULL OR i.expires_at > now())
    AND (i.max_uses IS NULL OR i.uses_count < i.max_uses);
$function$;
