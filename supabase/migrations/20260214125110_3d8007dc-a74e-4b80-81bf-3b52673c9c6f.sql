-- Allow org members to read profiles of users in the same organization
CREATE POLICY "Org members can read fellow member profiles"
ON public.app_users
FOR SELECT
USING (
  EXISTS (
    SELECT 1 
    FROM public.org_members om1
    JOIN public.org_members om2 ON om1.org_id = om2.org_id
    JOIN public.app_users viewer ON viewer.id = om1.user_id
    WHERE viewer.auth_user_id = auth.uid()
      AND om1.is_active = true
      AND om2.is_active = true
      AND om2.user_id = app_users.id
  )
);