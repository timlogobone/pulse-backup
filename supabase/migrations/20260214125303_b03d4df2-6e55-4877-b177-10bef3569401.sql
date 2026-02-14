-- Create a function that allows org admins to delete their own accounts
CREATE OR REPLACE FUNCTION public.delete_account(_account_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id uuid;
BEGIN
  -- Get org_id and check permission
  SELECT org_id INTO v_org_id FROM ecommerce_accounts WHERE id = _account_id;
  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'Conta não encontrada';
  END IF;

  IF NOT (is_superadmin() OR is_org_admin(v_org_id)) THEN
    RAISE EXCEPTION 'Sem permissão para excluir esta conta';
  END IF;

  -- Delete all account data (same cascade as superadmin_delete_account)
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