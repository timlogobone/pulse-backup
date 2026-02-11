
-- Drop all RESTRICTIVE policies on ecommerce_accounts
DROP POLICY IF EXISTS "Org admins can create accounts" ON public.ecommerce_accounts;
DROP POLICY IF EXISTS "Org admins can delete accounts" ON public.ecommerce_accounts;
DROP POLICY IF EXISTS "Org admins can update accounts" ON public.ecommerce_accounts;
DROP POLICY IF EXISTS "Users can view authorized accounts" ON public.ecommerce_accounts;

-- Recreate as PERMISSIVE policies
CREATE POLICY "Org admins can create accounts"
ON public.ecommerce_accounts
FOR INSERT
TO authenticated
WITH CHECK (is_org_admin(org_id) OR is_superadmin());

CREATE POLICY "Org admins can delete accounts"
ON public.ecommerce_accounts
FOR DELETE
TO authenticated
USING (is_org_admin(org_id) OR is_superadmin());

CREATE POLICY "Org admins can update accounts"
ON public.ecommerce_accounts
FOR UPDATE
TO authenticated
USING (is_org_admin(org_id) OR is_superadmin());

CREATE POLICY "Users can view authorized accounts"
ON public.ecommerce_accounts
FOR SELECT
TO authenticated
USING (can_view_account(id));
