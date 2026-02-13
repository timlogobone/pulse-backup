
-- 1. Add permissions JSONB column to account_members
ALTER TABLE public.account_members 
ADD COLUMN IF NOT EXISTS permissions jsonb DEFAULT '{}'::jsonb;

-- 2. Create helper function to get account permissions
CREATE OR REPLACE FUNCTION public.get_account_permissions(_account_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(am.permissions, '{}'::jsonb) 
  FROM public.account_members am
  JOIN public.app_users au ON au.id = am.user_id
  WHERE am.account_id = _account_id
  AND au.auth_user_id = auth.uid()
  AND am.is_active = true
$$;

-- 3. Convert ALL RESTRICTIVE policies to PERMISSIVE
-- We need to DROP and recreate each one

-- account_integrations
DROP POLICY IF EXISTS "Account members can manage integrations" ON public.account_integrations;
DROP POLICY IF EXISTS "Account members can read integrations" ON public.account_integrations;
CREATE POLICY "Account members can manage integrations" ON public.account_integrations FOR ALL USING (can_access_account(account_id));

-- account_members
DROP POLICY IF EXISTS "Admins can add account members" ON public.account_members;
DROP POLICY IF EXISTS "Admins can delete account members" ON public.account_members;
DROP POLICY IF EXISTS "Admins can update account members" ON public.account_members;
DROP POLICY IF EXISTS "Users can view account members of authorized accounts" ON public.account_members;
CREATE POLICY "Users can view account members" ON public.account_members FOR SELECT USING (
  is_superadmin() OR 
  (EXISTS (SELECT 1 FROM ecommerce_accounts ea WHERE ea.id = account_members.account_id AND is_org_admin(ea.org_id))) OR 
  is_account_member(account_id)
);
CREATE POLICY "Admins can insert account members" ON public.account_members FOR INSERT WITH CHECK (
  is_superadmin() OR 
  (EXISTS (SELECT 1 FROM ecommerce_accounts ea WHERE ea.id = account_members.account_id AND is_org_admin(ea.org_id))) OR 
  (get_account_role(account_id) = 'account_admin'::account_role)
);
CREATE POLICY "Admins can update account members" ON public.account_members FOR UPDATE USING (
  is_superadmin() OR 
  (EXISTS (SELECT 1 FROM ecommerce_accounts ea WHERE ea.id = account_members.account_id AND is_org_admin(ea.org_id))) OR 
  (get_account_role(account_id) = 'account_admin'::account_role)
);
CREATE POLICY "Admins can delete account members" ON public.account_members FOR DELETE USING (
  is_superadmin() OR 
  (EXISTS (SELECT 1 FROM ecommerce_accounts ea WHERE ea.id = account_members.account_id AND is_org_admin(ea.org_id))) OR 
  (get_account_role(account_id) = 'account_admin'::account_role)
);

-- ads_spend_by_region
DROP POLICY IF EXISTS "Account members can manage ads spend by region" ON public.ads_spend_by_region;
DROP POLICY IF EXISTS "Account members can read ads spend by region" ON public.ads_spend_by_region;
CREATE POLICY "Account members can manage ads spend by region" ON public.ads_spend_by_region FOR ALL USING (can_access_account(account_id));

-- ai_insights
DROP POLICY IF EXISTS "Account members can manage insights" ON public.ai_insights;
DROP POLICY IF EXISTS "Account members can read insights" ON public.ai_insights;
CREATE POLICY "Account members can manage insights" ON public.ai_insights FOR ALL USING (can_access_account(account_id));

-- app_users
DROP POLICY IF EXISTS "Users can insert own profile" ON public.app_users;
DROP POLICY IF EXISTS "Users can read own profile" ON public.app_users;
DROP POLICY IF EXISTS "Users can update own profile" ON public.app_users;
CREATE POLICY "Users can read own profile" ON public.app_users FOR SELECT USING (auth_user_id = auth.uid() OR is_superadmin());
CREATE POLICY "Users can insert own profile" ON public.app_users FOR INSERT WITH CHECK (auth_user_id = auth.uid());
CREATE POLICY "Users can update own profile" ON public.app_users FOR UPDATE USING (auth_user_id = auth.uid());

-- campaign_budgets
DROP POLICY IF EXISTS "Account members can manage campaign budgets" ON public.campaign_budgets;
DROP POLICY IF EXISTS "Account members can read campaign budgets" ON public.campaign_budgets;
CREATE POLICY "Account members can manage campaign budgets" ON public.campaign_budgets FOR ALL USING (can_access_account(account_id));

-- channel_investment_allocation
DROP POLICY IF EXISTS "Account members can manage channel allocation" ON public.channel_investment_allocation;
DROP POLICY IF EXISTS "Account members can read channel allocation" ON public.channel_investment_allocation;
CREATE POLICY "Account members can manage channel allocation" ON public.channel_investment_allocation FOR ALL USING (can_access_account(account_id));

-- customer_cohort_summary
DROP POLICY IF EXISTS "Account members can manage cohort summary" ON public.customer_cohort_summary;
DROP POLICY IF EXISTS "Account members can read cohort summary" ON public.customer_cohort_summary;
CREATE POLICY "Account members can manage cohort summary" ON public.customer_cohort_summary FOR ALL USING (can_access_account(account_id));

-- customer_rfv_summary
DROP POLICY IF EXISTS "Account members can manage customer rfv" ON public.customer_rfv_summary;
DROP POLICY IF EXISTS "Account members can read customer rfv" ON public.customer_rfv_summary;
CREATE POLICY "Account members can manage customer rfv" ON public.customer_rfv_summary FOR ALL USING (can_access_account(account_id));

-- ecommerce_accounts
DROP POLICY IF EXISTS "Org admins can create accounts" ON public.ecommerce_accounts;
DROP POLICY IF EXISTS "Org admins can delete accounts" ON public.ecommerce_accounts;
DROP POLICY IF EXISTS "Org admins can update accounts" ON public.ecommerce_accounts;
DROP POLICY IF EXISTS "Users can view authorized accounts" ON public.ecommerce_accounts;
CREATE POLICY "Users can view authorized accounts" ON public.ecommerce_accounts FOR SELECT USING (can_view_account(id));
CREATE POLICY "Org admins can create accounts" ON public.ecommerce_accounts FOR INSERT WITH CHECK (is_org_admin(org_id) OR is_superadmin());
CREATE POLICY "Org admins can update accounts" ON public.ecommerce_accounts FOR UPDATE USING (is_org_admin(org_id) OR is_superadmin());
CREATE POLICY "Org admins can delete accounts" ON public.ecommerce_accounts FOR DELETE USING (is_org_admin(org_id) OR is_superadmin());

-- ecommerce_orders
DROP POLICY IF EXISTS "Account members can manage orders" ON public.ecommerce_orders;
DROP POLICY IF EXISTS "Account members can read orders" ON public.ecommerce_orders;
CREATE POLICY "Account members can manage orders" ON public.ecommerce_orders FOR ALL USING (can_access_account(account_id));

-- invitations
DROP POLICY IF EXISTS "Org admins can manage invitations" ON public.invitations;
DROP POLICY IF EXISTS "Org admins can read invitations" ON public.invitations;
CREATE POLICY "Org admins can manage invitations" ON public.invitations FOR ALL USING (
  (get_org_role(org_id) = ANY (ARRAY['org_owner'::org_role, 'org_admin'::org_role])) OR is_superadmin()
);

-- kpi_daily
DROP POLICY IF EXISTS "Account members can manage kpi" ON public.kpi_daily;
DROP POLICY IF EXISTS "Account members can read kpi" ON public.kpi_daily;
CREATE POLICY "Account members can manage kpi" ON public.kpi_daily FOR ALL USING (can_access_account(account_id));

-- kpi_daily_by_product
DROP POLICY IF EXISTS "Account members can manage product kpi" ON public.kpi_daily_by_product;
DROP POLICY IF EXISTS "Account members can read product kpi" ON public.kpi_daily_by_product;
CREATE POLICY "Account members can manage product kpi" ON public.kpi_daily_by_product FOR ALL USING (can_access_account(account_id));

-- kpi_daily_by_region
DROP POLICY IF EXISTS "Account members can manage regional kpi" ON public.kpi_daily_by_region;
DROP POLICY IF EXISTS "Account members can read regional kpi" ON public.kpi_daily_by_region;
CREATE POLICY "Account members can manage regional kpi" ON public.kpi_daily_by_region FOR ALL USING (can_access_account(account_id));

-- kpi_monthly_manual
DROP POLICY IF EXISTS "Account members can manage manual kpi" ON public.kpi_monthly_manual;
DROP POLICY IF EXISTS "Account members can read manual kpi" ON public.kpi_monthly_manual;
CREATE POLICY "Account members can manage manual kpi" ON public.kpi_monthly_manual FOR ALL USING (can_access_account(account_id));

-- meta_ad_insights
DROP POLICY IF EXISTS "Account members can manage meta ad insights" ON public.meta_ad_insights;
DROP POLICY IF EXISTS "Account members can read meta ad insights" ON public.meta_ad_insights;
CREATE POLICY "Account members can manage meta ad insights" ON public.meta_ad_insights FOR ALL USING (can_access_account(account_id));

-- org_members
DROP POLICY IF EXISTS "Admins can manage org members" ON public.org_members;
DROP POLICY IF EXISTS "Members can read org members" ON public.org_members;
CREATE POLICY "Members can read org members" ON public.org_members FOR SELECT USING (is_org_member(org_id) OR is_superadmin());
CREATE POLICY "Admins can manage org members" ON public.org_members FOR ALL USING (
  (get_org_role(org_id) = ANY (ARRAY['org_owner'::org_role, 'org_admin'::org_role])) OR is_superadmin()
);

-- org_requests
DROP POLICY IF EXISTS "Superadmin can update org requests" ON public.org_requests;
DROP POLICY IF EXISTS "Users can create org requests" ON public.org_requests;
DROP POLICY IF EXISTS "Users can read own org requests" ON public.org_requests;
CREATE POLICY "Users can read own org requests" ON public.org_requests FOR SELECT USING (requester_auth_user_id = auth.uid() OR is_superadmin());
CREATE POLICY "Users can create org requests" ON public.org_requests FOR INSERT WITH CHECK (requester_auth_user_id = auth.uid());
CREATE POLICY "Superadmin can update org requests" ON public.org_requests FOR UPDATE USING (is_superadmin());

-- org_usage
DROP POLICY IF EXISTS "Org admins can view usage" ON public.org_usage;
DROP POLICY IF EXISTS "Superadmin can manage usage" ON public.org_usage;
CREATE POLICY "Org admins can view usage" ON public.org_usage FOR SELECT USING (is_org_admin(org_id) OR is_superadmin());
CREATE POLICY "Superadmin can manage usage" ON public.org_usage FOR ALL USING (is_superadmin());

-- organizations
DROP POLICY IF EXISTS "Authenticated users can create orgs via function" ON public.organizations;
DROP POLICY IF EXISTS "Members can read orgs" ON public.organizations;
DROP POLICY IF EXISTS "Owners can update orgs" ON public.organizations;
DROP POLICY IF EXISTS "Superadmin can manage orgs" ON public.organizations;
CREATE POLICY "Members can read orgs" ON public.organizations FOR SELECT USING (is_superadmin() OR is_org_member(id));
CREATE POLICY "Authenticated users can create orgs" ON public.organizations FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND owner_auth_user_id = auth.uid());
CREATE POLICY "Owners can update orgs" ON public.organizations FOR UPDATE USING (get_org_role(id) = 'org_owner'::org_role OR is_superadmin());
CREATE POLICY "Superadmin can manage orgs" ON public.organizations FOR ALL USING (is_superadmin());

-- payment_fee_rules
DROP POLICY IF EXISTS "Account members can manage fee rules" ON public.payment_fee_rules;
DROP POLICY IF EXISTS "Account members can read fee rules" ON public.payment_fee_rules;
CREATE POLICY "Account members can manage fee rules" ON public.payment_fee_rules FOR ALL USING (can_access_account(account_id));

-- plan_drivers
DROP POLICY IF EXISTS "Account members can manage drivers" ON public.plan_drivers;
DROP POLICY IF EXISTS "Account members can read drivers" ON public.plan_drivers;
CREATE POLICY "Account members can manage drivers" ON public.plan_drivers FOR ALL USING (can_access_account(account_id));

-- plan_month_drivers
DROP POLICY IF EXISTS "Account members can manage month drivers" ON public.plan_month_drivers;
DROP POLICY IF EXISTS "Account members can read month drivers" ON public.plan_month_drivers;
CREATE POLICY "Account members can manage month drivers" ON public.plan_month_drivers FOR ALL USING (can_access_account(account_id));

-- plan_month_targets
DROP POLICY IF EXISTS "Account members can manage targets" ON public.plan_month_targets;
DROP POLICY IF EXISTS "Account members can read targets" ON public.plan_month_targets;
CREATE POLICY "Account members can manage targets" ON public.plan_month_targets FOR ALL USING (can_access_account(account_id));

-- plans
DROP POLICY IF EXISTS "Anyone can read active plans" ON public.plans;
DROP POLICY IF EXISTS "Superadmin can manage plans" ON public.plans;
CREATE POLICY "Anyone can read active plans" ON public.plans FOR SELECT USING (is_active = true OR is_superadmin());
CREATE POLICY "Superadmin can manage plans" ON public.plans FOR ALL USING (is_superadmin());

-- projection_scenarios
DROP POLICY IF EXISTS "Account members can manage scenarios" ON public.projection_scenarios;
DROP POLICY IF EXISTS "Account members can read scenarios" ON public.projection_scenarios;
CREATE POLICY "Account members can manage scenarios" ON public.projection_scenarios FOR ALL USING (can_access_account(account_id));

-- social_instagram_daily
DROP POLICY IF EXISTS "Account members can manage daily instagram data" ON public.social_instagram_daily;
DROP POLICY IF EXISTS "Account members can read daily instagram data" ON public.social_instagram_daily;
CREATE POLICY "Account members can manage daily instagram data" ON public.social_instagram_daily FOR ALL USING (can_access_account(account_id));

-- social_instagram_monthly
DROP POLICY IF EXISTS "Account members can manage social instagram data" ON public.social_instagram_monthly;
DROP POLICY IF EXISTS "Account members can read social instagram data" ON public.social_instagram_monthly;
CREATE POLICY "Account members can manage social instagram data" ON public.social_instagram_monthly FOR ALL USING (can_access_account(account_id));

-- subscriptions
DROP POLICY IF EXISTS "Org members can read subscriptions" ON public.subscriptions;
DROP POLICY IF EXISTS "Superadmin can manage subscriptions" ON public.subscriptions;
CREATE POLICY "Org members can read subscriptions" ON public.subscriptions FOR SELECT USING (is_org_member(org_id) OR is_superadmin());
CREATE POLICY "Superadmin can manage subscriptions" ON public.subscriptions FOR ALL USING (is_superadmin());

-- sync_logs
DROP POLICY IF EXISTS "Account members can insert sync logs" ON public.sync_logs;
DROP POLICY IF EXISTS "Account members can read sync logs" ON public.sync_logs;
CREATE POLICY "Account members can read sync logs" ON public.sync_logs FOR SELECT USING (can_access_account(account_id));
CREATE POLICY "Account members can insert sync logs" ON public.sync_logs FOR INSERT WITH CHECK (can_access_account(account_id));

-- sync_queue
DROP POLICY IF EXISTS "Account members can delete sync queue" ON public.sync_queue;
DROP POLICY IF EXISTS "Account members can insert sync queue" ON public.sync_queue;
DROP POLICY IF EXISTS "Account members can read sync queue" ON public.sync_queue;
DROP POLICY IF EXISTS "Account members can update sync queue" ON public.sync_queue;
CREATE POLICY "Account members can manage sync queue" ON public.sync_queue FOR ALL USING (can_access_account(account_id));

-- tasks
DROP POLICY IF EXISTS "Account members can manage tasks" ON public.tasks;
DROP POLICY IF EXISTS "Account members can read tasks" ON public.tasks;
CREATE POLICY "Account members can manage tasks" ON public.tasks FOR ALL USING (can_access_account(account_id));

-- user_access (check if policies exist)
-- user_roles (check if policies exist)
