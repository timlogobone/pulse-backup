-- Fix recursive RLS on public.user_roles by using SECURITY DEFINER helper

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Superadmins can manage all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users can read own roles" ON public.user_roles;

-- Users can always read their own roles
CREATE POLICY "Users can read own roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Superadmins can manage (read/write) all roles without recursive RLS
CREATE POLICY "Superadmins can manage all roles"
ON public.user_roles
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'superadmin'))
WITH CHECK (public.has_role(auth.uid(), 'superadmin'));

-- Ensure timlogo@gmail.com auth user has superadmin role
INSERT INTO public.user_roles (user_id, role)
VALUES ('82076d7a-893f-4eea-bd8a-bd42aa1c2cdd', 'superadmin')
ON CONFLICT (user_id, role) DO NOTHING;