-- =====================================================
-- FASE 1: MULTI-TENANT SAAS ARCHITECTURE
-- =====================================================

-- 1. Adicionar status e campos de aprovação na tabela organizations
ALTER TABLE public.organizations 
ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS approved_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS approved_by uuid;

-- 2. Criar índice único para slug (garantir unicidade)
CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_slug_unique 
ON public.organizations(slug) WHERE slug IS NOT NULL;

-- 3. Função para normalizar texto em slug
CREATE OR REPLACE FUNCTION public.normalize_slug(input_text text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  result text;
BEGIN
  -- Converter para lowercase
  result := lower(input_text);
  
  -- Remover acentos (transliterar)
  result := translate(result, 
    'àáâãäåèéêëìíîïòóôõöùúûüýÿñç',
    'aaaaaaeeeeiiiiooooouuuuyync');
  
  -- Substituir espaços e caracteres especiais por hífen
  result := regexp_replace(result, '[^a-z0-9]+', '-', 'g');
  
  -- Remover hífens no início e fim
  result := trim(both '-' from result);
  
  -- Remover hífens duplicados
  result := regexp_replace(result, '-+', '-', 'g');
  
  RETURN result;
END;
$$;

-- 4. Função para gerar slug único
CREATE OR REPLACE FUNCTION public.generate_unique_slug(org_name text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base_slug text;
  final_slug text;
  suffixes text[] := ARRAY['br', 'group', 'hq', 'team', 'co'];
  suffix text;
  counter int := 2;
BEGIN
  -- Gerar slug base
  base_slug := normalize_slug(org_name);
  
  -- Tentar slug base primeiro
  IF NOT EXISTS (SELECT 1 FROM organizations WHERE slug = base_slug) THEN
    RETURN base_slug;
  END IF;
  
  -- Tentar sufixos semânticos
  FOREACH suffix IN ARRAY suffixes LOOP
    final_slug := base_slug || '-' || suffix;
    IF NOT EXISTS (SELECT 1 FROM organizations WHERE slug = final_slug) THEN
      RETURN final_slug;
    END IF;
  END LOOP;
  
  -- Fallback: incremento numérico
  LOOP
    final_slug := base_slug || '-' || counter::text;
    IF NOT EXISTS (SELECT 1 FROM organizations WHERE slug = final_slug) THEN
      RETURN final_slug;
    END IF;
    counter := counter + 1;
    EXIT WHEN counter > 100; -- Segurança contra loop infinito
  END LOOP;
  
  -- Último recurso: adicionar parte aleatória curta
  RETURN base_slug || '-' || substr(md5(random()::text), 1, 4);
END;
$$;

-- 5. Função para verificar disponibilidade de slug
CREATE OR REPLACE FUNCTION public.check_slug_availability(desired_slug text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  normalized text;
  suggestions text[] := ARRAY[]::text[];
  suffixes text[] := ARRAY['br', 'group', 'hq', 'team', 'co'];
  suffix text;
  counter int := 2;
BEGIN
  normalized := normalize_slug(desired_slug);
  
  -- Se disponível, retornar sucesso
  IF NOT EXISTS (SELECT 1 FROM organizations WHERE slug = normalized) THEN
    RETURN jsonb_build_object(
      'available', true,
      'slug', normalized,
      'suggestions', '[]'::jsonb
    );
  END IF;
  
  -- Gerar sugestões
  FOREACH suffix IN ARRAY suffixes LOOP
    IF NOT EXISTS (SELECT 1 FROM organizations WHERE slug = normalized || '-' || suffix) THEN
      suggestions := array_append(suggestions, normalized || '-' || suffix);
      IF array_length(suggestions, 1) >= 3 THEN
        EXIT;
      END IF;
    END IF;
  END LOOP;
  
  -- Adicionar incrementos se necessário
  WHILE array_length(suggestions, 1) < 3 AND counter <= 10 LOOP
    IF NOT EXISTS (SELECT 1 FROM organizations WHERE slug = normalized || '-' || counter::text) THEN
      suggestions := array_append(suggestions, normalized || '-' || counter::text);
    END IF;
    counter := counter + 1;
  END LOOP;
  
  RETURN jsonb_build_object(
    'available', false,
    'slug', normalized,
    'suggestions', to_jsonb(suggestions)
  );
END;
$$;

-- 6. Função transacional para criar organização (self-serve)
CREATE OR REPLACE FUNCTION public.create_organization(
  org_name text,
  custom_slug text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_org_id uuid;
  final_slug text;
  app_user_id uuid;
  auth_user_id uuid;
BEGIN
  -- Obter auth user id
  auth_user_id := auth.uid();
  
  IF auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;
  
  -- Obter app_user_id
  SELECT id INTO app_user_id FROM app_users WHERE app_users.auth_user_id = create_organization.auth_user_id;
  
  IF app_user_id IS NULL THEN
    RAISE EXCEPTION 'Perfil de usuário não encontrado';
  END IF;
  
  -- Verificar se usuário já é owner de alguma org
  IF EXISTS (
    SELECT 1 FROM org_members om 
    WHERE om.user_id = app_user_id AND om.role = 'org_owner'
  ) THEN
    RAISE EXCEPTION 'Usuário já é proprietário de uma organização';
  END IF;
  
  -- Gerar ou validar slug
  IF custom_slug IS NOT NULL AND custom_slug != '' THEN
    final_slug := normalize_slug(custom_slug);
    IF EXISTS (SELECT 1 FROM organizations WHERE slug = final_slug) THEN
      RAISE EXCEPTION 'Slug já está em uso';
    END IF;
  ELSE
    final_slug := generate_unique_slug(org_name);
  END IF;
  
  -- Criar organização
  INSERT INTO organizations (name, slug, status, owner_auth_user_id)
  VALUES (org_name, final_slug, 'pending', auth_user_id)
  RETURNING id INTO new_org_id;
  
  -- Adicionar usuário como org_owner
  INSERT INTO org_members (org_id, user_id, role, is_active)
  VALUES (new_org_id, app_user_id, 'org_owner', true);
  
  RETURN jsonb_build_object(
    'success', true,
    'org_id', new_org_id,
    'slug', final_slug,
    'status', 'pending'
  );
END;
$$;

-- 7. Função para Super Admin aprovar organização
CREATE OR REPLACE FUNCTION public.approve_organization(org_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Verificar se é superadmin
  IF NOT is_superadmin() THEN
    RAISE EXCEPTION 'Apenas Super Admin pode aprovar organizações';
  END IF;
  
  -- Atualizar status da org
  UPDATE organizations 
  SET status = 'active', 
      approved_at = now(), 
      approved_by = auth.uid()
  WHERE id = org_id AND status = 'pending';
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organização não encontrada ou já aprovada';
  END IF;
  
  -- Atualizar user_access do owner para approved
  UPDATE user_access 
  SET status = 'approved', 
      approved_at = now(), 
      approved_by = auth.uid()
  WHERE auth_user_id = (SELECT owner_auth_user_id FROM organizations WHERE id = org_id)
    AND status = 'pending';
  
  RETURN jsonb_build_object(
    'success', true,
    'org_id', org_id,
    'status', 'active'
  );
END;
$$;

-- 8. Função para suspender organização
CREATE OR REPLACE FUNCTION public.suspend_organization(org_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT is_superadmin() THEN
    RAISE EXCEPTION 'Apenas Super Admin pode suspender organizações';
  END IF;
  
  UPDATE organizations SET status = 'suspended' WHERE id = org_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organização não encontrada';
  END IF;
  
  RETURN jsonb_build_object('success', true, 'org_id', org_id, 'status', 'suspended');
END;
$$;

-- 9. Atualizar RLS para organizations considerando status
DROP POLICY IF EXISTS "Members can read orgs" ON organizations;
CREATE POLICY "Members can read orgs"
ON organizations FOR SELECT
USING (
  is_superadmin() 
  OR is_org_member(id)
);

-- 10. Política para criação de org via função (qualquer usuário autenticado)
DROP POLICY IF EXISTS "Authenticated users can create orgs via function" ON organizations;
CREATE POLICY "Authenticated users can create orgs via function"
ON organizations FOR INSERT
WITH CHECK (
  auth.uid() IS NOT NULL 
  AND owner_auth_user_id = auth.uid()
);

-- 11. Dar permissão de execução das funções
GRANT EXECUTE ON FUNCTION public.normalize_slug(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_slug_availability(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_organization(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_organization(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.suspend_organization(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.generate_unique_slug(text) TO authenticated;