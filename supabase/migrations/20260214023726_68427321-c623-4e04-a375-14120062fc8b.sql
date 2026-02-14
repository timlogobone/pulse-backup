
-- RPC: Super Admin can create an organization and assign an owner by email
CREATE OR REPLACE FUNCTION public.superadmin_create_organization(
  _name text,
  _owner_email text DEFAULT NULL,
  _org_type org_type DEFAULT 'brand'::org_type
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_org_id uuid;
  v_slug text;
  v_owner_app_user_id uuid;
  v_owner_auth_user_id uuid;
BEGIN
  IF NOT is_superadmin() THEN
    RAISE EXCEPTION 'Apenas Super Admin pode usar esta função';
  END IF;

  v_slug := generate_unique_slug(_name);

  -- If owner email provided, find the user
  IF _owner_email IS NOT NULL AND _owner_email != '' THEN
    SELECT au.id, au.auth_user_id INTO v_owner_app_user_id, v_owner_auth_user_id
    FROM app_users au WHERE au.email = _owner_email;
  END IF;

  INSERT INTO organizations (name, slug, status, owner_auth_user_id, org_type)
  VALUES (_name, v_slug, 'active', v_owner_auth_user_id, _org_type)
  RETURNING id INTO v_org_id;

  -- Add owner as org_owner if found
  IF v_owner_app_user_id IS NOT NULL THEN
    INSERT INTO org_members (org_id, user_id, role, is_active)
    VALUES (v_org_id, v_owner_app_user_id, 'org_owner', true)
    ON CONFLICT DO NOTHING;

    -- Auto-approve user access if pending
    UPDATE user_access SET status = 'approved', approved_at = now(), approved_by = auth.uid()
    WHERE auth_user_id = v_owner_auth_user_id AND status = 'pending';
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'org_id', v_org_id,
    'slug', v_slug,
    'owner_found', v_owner_app_user_id IS NOT NULL
  );
END;
$$;

-- RPC: Delete organization (cascading)
CREATE OR REPLACE FUNCTION public.delete_organization(_org_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_account_ids uuid[];
BEGIN
  IF NOT is_superadmin() THEN
    RAISE EXCEPTION 'Apenas Super Admin pode deletar organizações';
  END IF;

  -- Collect account IDs
  SELECT array_agg(id) INTO v_account_ids FROM ecommerce_accounts WHERE org_id = _org_id;

  -- Delete account-level data
  IF v_account_ids IS NOT NULL THEN
    DELETE FROM account_members WHERE account_id = ANY(v_account_ids);
    DELETE FROM account_integrations WHERE account_id = ANY(v_account_ids);
    DELETE FROM kpi_daily WHERE account_id = ANY(v_account_ids);
    DELETE FROM kpi_daily_by_product WHERE account_id = ANY(v_account_ids);
    DELETE FROM kpi_daily_by_region WHERE account_id = ANY(v_account_ids);
    DELETE FROM ecommerce_orders WHERE account_id = ANY(v_account_ids);
    DELETE FROM ai_insights WHERE account_id = ANY(v_account_ids);
    DELETE FROM tasks WHERE account_id = ANY(v_account_ids);
    DELETE FROM plan_month_targets WHERE account_id = ANY(v_account_ids);
    DELETE FROM plan_month_drivers WHERE account_id = ANY(v_account_ids);
    DELETE FROM plan_drivers WHERE account_id = ANY(v_account_ids);
    DELETE FROM campaign_budgets WHERE account_id = ANY(v_account_ids);
    DELETE FROM meta_ad_insights WHERE account_id = ANY(v_account_ids);
    DELETE FROM ads_spend_by_region WHERE account_id = ANY(v_account_ids);
    DELETE FROM customer_rfv_summary WHERE account_id = ANY(v_account_ids);
    DELETE FROM customer_cohort_summary WHERE account_id = ANY(v_account_ids);
    DELETE FROM sync_logs WHERE account_id = ANY(v_account_ids);
    DELETE FROM sync_queue WHERE account_id = ANY(v_account_ids);
    DELETE FROM payment_fee_rules WHERE account_id = ANY(v_account_ids);
    DELETE FROM projection_scenarios WHERE account_id = ANY(v_account_ids);
    DELETE FROM social_instagram_daily WHERE account_id = ANY(v_account_ids);
    DELETE FROM social_instagram_monthly WHERE account_id = ANY(v_account_ids);
    DELETE FROM channel_investment_allocation WHERE account_id = ANY(v_account_ids);
    DELETE FROM kpi_monthly_manual WHERE account_id = ANY(v_account_ids);
    DELETE FROM ecommerce_accounts WHERE org_id = _org_id;
  END IF;

  -- Delete org-level data
  DELETE FROM invitations WHERE org_id = _org_id;
  DELETE FROM org_usage WHERE org_id = _org_id;
  DELETE FROM org_members WHERE org_id = _org_id;
  DELETE FROM subscriptions WHERE org_id = _org_id;
  DELETE FROM organizations WHERE id = _org_id;

  RETURN jsonb_build_object('success', true, 'org_id', _org_id);
END;
$$;

-- RPC: Delete a user completely
CREATE OR REPLACE FUNCTION public.superadmin_delete_user(_auth_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_app_user_id uuid;
BEGIN
  IF NOT is_superadmin() THEN
    RAISE EXCEPTION 'Apenas Super Admin pode deletar usuários';
  END IF;

  SELECT id INTO v_app_user_id FROM app_users WHERE auth_user_id = _auth_user_id;

  IF v_app_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não encontrado';
  END IF;

  -- Remove from account members
  DELETE FROM account_members WHERE user_id = v_app_user_id;
  -- Remove from org members
  DELETE FROM org_members WHERE user_id = v_app_user_id;
  -- Remove user roles
  DELETE FROM user_roles WHERE user_id = _auth_user_id;
  -- Remove user access
  DELETE FROM user_access WHERE auth_user_id = _auth_user_id;
  -- Remove app user
  DELETE FROM app_users WHERE id = v_app_user_id;

  RETURN jsonb_build_object('success', true, 'auth_user_id', _auth_user_id);
END;
$$;

-- RPC: Superadmin create invite with token generation
CREATE OR REPLACE FUNCTION public.superadmin_create_invite(
  _email text,
  _org_id uuid,
  _role org_role DEFAULT 'org_member'::org_role,
  _invite_scope invite_scope DEFAULT 'org'::invite_scope,
  _target_account_id uuid DEFAULT NULL,
  _account_roles jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_token text;
  v_invite_id uuid;
BEGIN
  IF NOT is_superadmin() THEN
    RAISE EXCEPTION 'Apenas Super Admin pode usar esta função';
  END IF;

  v_token := encode(gen_random_bytes(32), 'hex');

  INSERT INTO invitations (email, org_id, role, invite_scope, target_account_id, account_roles, token, invited_by, expires_at)
  VALUES (_email, _org_id, _role, _invite_scope, _target_account_id, _account_roles, v_token, auth.uid(), now() + interval '30 days')
  RETURNING id INTO v_invite_id;

  RETURN jsonb_build_object(
    'success', true,
    'invite_id', v_invite_id,
    'token', v_token
  );
END;
$$;

-- RPC: Delete account
CREATE OR REPLACE FUNCTION public.superadmin_delete_account(_account_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_org_id uuid;
BEGIN
  IF NOT is_superadmin() THEN
    RAISE EXCEPTION 'Apenas Super Admin pode deletar contas';
  END IF;

  SELECT org_id INTO v_org_id FROM ecommerce_accounts WHERE id = _account_id;
  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'Conta não encontrada';
  END IF;

  -- Delete all account data
  DELETE FROM account_members WHERE account_id = _account_id;
  DELETE FROM account_integrations WHERE account_id = _account_id;
  DELETE FROM kpi_daily WHERE account_id = _account_id;
  DELETE FROM kpi_daily_by_product WHERE account_id = _account_id;
  DELETE FROM kpi_daily_by_region WHERE account_id = _account_id;
  DELETE FROM ecommerce_orders WHERE account_id = _account_id;
  DELETE FROM ai_insights WHERE account_id = _account_id;
  DELETE FROM tasks WHERE account_id = _account_id;
  DELETE FROM plan_month_targets WHERE account_id = _account_id;
  DELETE FROM plan_month_drivers WHERE account_id = _account_id;
  DELETE FROM plan_drivers WHERE account_id = _account_id;
  DELETE FROM campaign_budgets WHERE account_id = _account_id;
  DELETE FROM meta_ad_insights WHERE account_id = _account_id;
  DELETE FROM ads_spend_by_region WHERE account_id = _account_id;
  DELETE FROM customer_rfv_summary WHERE account_id = _account_id;
  DELETE FROM customer_cohort_summary WHERE account_id = _account_id;
  DELETE FROM sync_logs WHERE account_id = _account_id;
  DELETE FROM sync_queue WHERE account_id = _account_id;
  DELETE FROM payment_fee_rules WHERE account_id = _account_id;
  DELETE FROM projection_scenarios WHERE account_id = _account_id;
  DELETE FROM social_instagram_daily WHERE account_id = _account_id;
  DELETE FROM social_instagram_monthly WHERE account_id = _account_id;
  DELETE FROM channel_investment_allocation WHERE account_id = _account_id;
  DELETE FROM kpi_monthly_manual WHERE account_id = _account_id;
  DELETE FROM ecommerce_accounts WHERE id = _account_id;

  -- Update org usage
  PERFORM update_org_usage(v_org_id);

  RETURN jsonb_build_object('success', true, 'account_id', _account_id);
END;
$$;
