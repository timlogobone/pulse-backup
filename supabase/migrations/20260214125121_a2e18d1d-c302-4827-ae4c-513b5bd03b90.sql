-- Drop the recursive policy
DROP POLICY IF EXISTS "Org members can read fellow member profiles" ON public.app_users;

-- Create a security definer function to check if two users share an org
CREATE OR REPLACE FUNCTION public.shares_org_with_viewer(_app_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM public.org_members om1
    JOIN public.org_members om2 ON om1.org_id = om2.org_id
    JOIN public.app_users viewer ON viewer.id = om1.user_id
    WHERE viewer.auth_user_id = auth.uid()
      AND om1.is_active = true
      AND om2.is_active = true
      AND om2.user_id = _app_user_id
  )
$$;

-- Re-create the policy using the function
CREATE POLICY "Org members can read fellow member profiles"
ON public.app_users
FOR SELECT
USING (shares_org_with_viewer(id));