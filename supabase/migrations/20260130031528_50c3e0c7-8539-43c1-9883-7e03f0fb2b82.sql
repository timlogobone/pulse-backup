-- Fix the create_organization function - variable reference issue
CREATE OR REPLACE FUNCTION public.create_organization(org_name text, custom_slug text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  new_org_id uuid;
  final_slug text;
  v_app_user_id uuid;
  v_auth_user_id uuid;
BEGIN
  -- Obter auth user id
  v_auth_user_id := auth.uid();
  
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;
  
  -- Obter app_user_id
  SELECT id INTO v_app_user_id FROM app_users WHERE auth_user_id = v_auth_user_id;
  
  IF v_app_user_id IS NULL THEN
    RAISE EXCEPTION 'Perfil de usuário não encontrado';
  END IF;
  
  -- Verificar se usuário já é owner de alguma org
  IF EXISTS (
    SELECT 1 FROM org_members om 
    WHERE om.user_id = v_app_user_id AND om.role = 'org_owner'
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
  VALUES (org_name, final_slug, 'pending', v_auth_user_id)
  RETURNING id INTO new_org_id;
  
  -- Adicionar usuário como org_owner
  INSERT INTO org_members (org_id, user_id, role, is_active)
  VALUES (new_org_id, v_app_user_id, 'org_owner', true);
  
  RETURN jsonb_build_object(
    'success', true,
    'org_id', new_org_id,
    'slug', final_slug,
    'status', 'pending'
  );
END;
$function$;