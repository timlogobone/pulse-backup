-- ENUMS
CREATE TYPE public.user_role AS ENUM ('owner', 'admin', 'member', 'viewer');
CREATE TYPE public.access_status AS ENUM ('pending', 'approved', 'blocked');
CREATE TYPE public.subscription_status AS ENUM ('trial', 'active', 'past_due', 'canceled');

-- 1) app_users
CREATE TABLE public.app_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE NOT NULL,
  name TEXT,
  email TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2) user_access
CREATE TABLE public.user_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE NOT NULL,
  status public.access_status NOT NULL DEFAULT 'pending',
  signup_source TEXT,
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3) org_requests
CREATE TABLE public.org_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_auth_user_id UUID NOT NULL,
  org_name TEXT,
  segment TEXT,
  message TEXT,
  status TEXT DEFAULT 'new',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4) plans
CREATE TABLE public.plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  price_monthly NUMERIC DEFAULT 0,
  limits JSONB DEFAULT '{}'::jsonb,
  features JSONB DEFAULT '{}'::jsonb,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 5) organizations
CREATE TABLE public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE,
  owner_auth_user_id UUID,
  plan_id UUID REFERENCES public.plans(id),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 6) org_members
CREATE TABLE public.org_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.app_users(id) ON DELETE CASCADE NOT NULL,
  role public.user_role NOT NULL DEFAULT 'member',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(org_id, user_id)
);

-- 7) ecommerce_accounts
CREATE TABLE public.ecommerce_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  platform TEXT,
  timezone TEXT DEFAULT 'America/Sao_Paulo',
  currency TEXT DEFAULT 'BRL',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 8) plan_drivers
CREATE TABLE public.plan_drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE NOT NULL,
  year INT NOT NULL,
  retention_rate NUMERIC,
  approval_rate NUMERIC,
  conversion_rate NUMERIC,
  avg_ticket NUMERIC,
  cps_media NUMERIC,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(account_id, year)
);

-- 9) plan_month_targets
CREATE TABLE public.plan_month_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE NOT NULL,
  year INT NOT NULL,
  month INT NOT NULL,
  target_revenue NUMERIC NOT NULL DEFAULT 0,
  target_spend NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(account_id, year, month)
);

-- 10) kpi_daily
CREATE TABLE public.kpi_daily (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE NOT NULL,
  date DATE NOT NULL,
  revenue NUMERIC DEFAULT 0,
  spend NUMERIC DEFAULT 0,
  sessions BIGINT DEFAULT 0,
  orders_paid BIGINT DEFAULT 0,
  orders_approved BIGINT DEFAULT 0,
  roas NUMERIC,
  cps NUMERIC,
  conv_rate NUMERIC,
  approval_rate NUMERIC,
  ticket NUMERIC,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(account_id, date)
);

-- 11) weekly_share_model
CREATE TABLE public.weekly_share_model (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE NOT NULL,
  year INT NOT NULL,
  window_months INT NOT NULL DEFAULT 12,
  w1_share NUMERIC,
  w2_share NUMERIC,
  w3_share NUMERIC,
  w4_share NUMERIC,
  months_included INT DEFAULT 0,
  method TEXT DEFAULT 'simple',
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(account_id, year, window_months)
);

-- 12) ai_insights
CREATE TABLE public.ai_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE NOT NULL,
  date DATE NOT NULL,
  scope TEXT NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity INT DEFAULT 2,
  data JSONB DEFAULT '{}'::jsonb,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 13) tasks
CREATE TABLE public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE NOT NULL,
  created_by UUID REFERENCES public.app_users(id),
  title TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'open',
  ice_score NUMERIC,
  due_date DATE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 14) subscriptions
CREATE TABLE public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
  plan_id UUID REFERENCES public.plans(id),
  status public.subscription_status DEFAULT 'trial',
  started_at TIMESTAMPTZ DEFAULT now(),
  renew_at TIMESTAMPTZ,
  canceled_at TIMESTAMPTZ
);

-- 15) invitations
CREATE TABLE public.invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
  email TEXT NOT NULL,
  role public.user_role NOT NULL DEFAULT 'member',
  token TEXT UNIQUE,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 16) projection_scenarios (for saving projection simulations)
CREATE TABLE public.projection_scenarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE NOT NULL,
  created_by UUID REFERENCES public.app_users(id),
  name TEXT NOT NULL,
  inputs JSONB NOT NULL DEFAULT '{}'::jsonb,
  outputs JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ENABLE RLS ON ALL TABLES
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ecommerce_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_month_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kpi_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_share_model ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projection_scenarios ENABLE ROW LEVEL SECURITY;

-- SECURITY DEFINER FUNCTIONS

-- Check if user is superadmin (via JWT claim)
CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (auth.jwt() -> 'app_metadata' ->> 'app_role') = 'superadmin',
    false
  )
$$;

-- Check if user has approved access
CREATE OR REPLACE FUNCTION public.is_approved()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_access
    WHERE auth_user_id = auth.uid()
    AND status = 'approved'
  )
$$;

-- Get app_user id from auth_user_id
CREATE OR REPLACE FUNCTION public.get_app_user_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.app_users WHERE auth_user_id = auth.uid()
$$;

-- Check if user is member of org
CREATE OR REPLACE FUNCTION public.is_org_member(_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.org_members om
    JOIN public.app_users au ON au.id = om.user_id
    WHERE om.org_id = _org_id
    AND au.auth_user_id = auth.uid()
    AND om.is_active = true
  )
$$;

-- Check org role
CREATE OR REPLACE FUNCTION public.get_org_role(_org_id UUID)
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT om.role FROM public.org_members om
  JOIN public.app_users au ON au.id = om.user_id
  WHERE om.org_id = _org_id
  AND au.auth_user_id = auth.uid()
  AND om.is_active = true
$$;

-- Check if user can access account (via org membership)
CREATE OR REPLACE FUNCTION public.can_access_account(_account_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_superadmin() OR EXISTS (
    SELECT 1 FROM public.ecommerce_accounts ea
    WHERE ea.id = _account_id
    AND public.is_org_member(ea.org_id)
  )
$$;

-- RLS POLICIES

-- app_users: users can read/update their own record, superadmin can read all
CREATE POLICY "Users can read own profile" ON public.app_users
  FOR SELECT USING (auth_user_id = auth.uid() OR public.is_superadmin());

CREATE POLICY "Users can update own profile" ON public.app_users
  FOR UPDATE USING (auth_user_id = auth.uid());

CREATE POLICY "Users can insert own profile" ON public.app_users
  FOR INSERT WITH CHECK (auth_user_id = auth.uid());

-- user_access: users can read own status, superadmin can read/write all
CREATE POLICY "Users can read own access" ON public.user_access
  FOR SELECT USING (auth_user_id = auth.uid() OR public.is_superadmin());

CREATE POLICY "Users can insert own access" ON public.user_access
  FOR INSERT WITH CHECK (auth_user_id = auth.uid());

CREATE POLICY "Superadmin can update access" ON public.user_access
  FOR UPDATE USING (public.is_superadmin());

-- org_requests: users can create/read own, superadmin reads all
CREATE POLICY "Users can create org requests" ON public.org_requests
  FOR INSERT WITH CHECK (requester_auth_user_id = auth.uid());

CREATE POLICY "Users can read own org requests" ON public.org_requests
  FOR SELECT USING (requester_auth_user_id = auth.uid() OR public.is_superadmin());

CREATE POLICY "Superadmin can update org requests" ON public.org_requests
  FOR UPDATE USING (public.is_superadmin());

-- plans: everyone can read active plans
CREATE POLICY "Anyone can read active plans" ON public.plans
  FOR SELECT USING (is_active = true OR public.is_superadmin());

CREATE POLICY "Superadmin can manage plans" ON public.plans
  FOR ALL USING (public.is_superadmin());

-- organizations: members can read, superadmin can manage
CREATE POLICY "Members can read orgs" ON public.organizations
  FOR SELECT USING (public.is_org_member(id) OR public.is_superadmin());

CREATE POLICY "Superadmin can manage orgs" ON public.organizations
  FOR ALL USING (public.is_superadmin());

CREATE POLICY "Owners can update orgs" ON public.organizations
  FOR UPDATE USING (
    public.get_org_role(id) = 'owner' OR public.is_superadmin()
  );

-- org_members: members can read own org members
CREATE POLICY "Members can read org members" ON public.org_members
  FOR SELECT USING (public.is_org_member(org_id) OR public.is_superadmin());

CREATE POLICY "Admins can manage org members" ON public.org_members
  FOR ALL USING (
    public.get_org_role(org_id) IN ('owner', 'admin') OR public.is_superadmin()
  );

-- ecommerce_accounts: org members can read
CREATE POLICY "Org members can read accounts" ON public.ecommerce_accounts
  FOR SELECT USING (public.is_org_member(org_id) OR public.is_superadmin());

CREATE POLICY "Org admins can manage accounts" ON public.ecommerce_accounts
  FOR ALL USING (
    public.get_org_role(org_id) IN ('owner', 'admin') OR public.is_superadmin()
  );

-- plan_drivers: account access
CREATE POLICY "Account members can read drivers" ON public.plan_drivers
  FOR SELECT USING (public.can_access_account(account_id));

CREATE POLICY "Account members can manage drivers" ON public.plan_drivers
  FOR ALL USING (public.can_access_account(account_id));

-- plan_month_targets: account access
CREATE POLICY "Account members can read targets" ON public.plan_month_targets
  FOR SELECT USING (public.can_access_account(account_id));

CREATE POLICY "Account members can manage targets" ON public.plan_month_targets
  FOR ALL USING (public.can_access_account(account_id));

-- kpi_daily: account access
CREATE POLICY "Account members can read kpi" ON public.kpi_daily
  FOR SELECT USING (public.can_access_account(account_id));

CREATE POLICY "Account members can manage kpi" ON public.kpi_daily
  FOR ALL USING (public.can_access_account(account_id));

-- weekly_share_model: account access
CREATE POLICY "Account members can read share model" ON public.weekly_share_model
  FOR SELECT USING (public.can_access_account(account_id));

CREATE POLICY "Account members can manage share model" ON public.weekly_share_model
  FOR ALL USING (public.can_access_account(account_id));

-- ai_insights: account access
CREATE POLICY "Account members can read insights" ON public.ai_insights
  FOR SELECT USING (public.can_access_account(account_id));

CREATE POLICY "Account members can manage insights" ON public.ai_insights
  FOR ALL USING (public.can_access_account(account_id));

-- tasks: account access
CREATE POLICY "Account members can read tasks" ON public.tasks
  FOR SELECT USING (public.can_access_account(account_id));

CREATE POLICY "Account members can manage tasks" ON public.tasks
  FOR ALL USING (public.can_access_account(account_id));

-- subscriptions: org members can read
CREATE POLICY "Org members can read subscriptions" ON public.subscriptions
  FOR SELECT USING (public.is_org_member(org_id) OR public.is_superadmin());

CREATE POLICY "Superadmin can manage subscriptions" ON public.subscriptions
  FOR ALL USING (public.is_superadmin());

-- invitations: org admins can manage
CREATE POLICY "Org admins can read invitations" ON public.invitations
  FOR SELECT USING (public.get_org_role(org_id) IN ('owner', 'admin') OR public.is_superadmin());

CREATE POLICY "Org admins can manage invitations" ON public.invitations
  FOR ALL USING (public.get_org_role(org_id) IN ('owner', 'admin') OR public.is_superadmin());

-- projection_scenarios: account access
CREATE POLICY "Account members can read scenarios" ON public.projection_scenarios
  FOR SELECT USING (public.can_access_account(account_id));

CREATE POLICY "Account members can manage scenarios" ON public.projection_scenarios
  FOR ALL USING (public.can_access_account(account_id));

-- TRIGGER: Auto-create app_user and user_access on auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.app_users (auth_user_id, email, name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)));
  
  INSERT INTO public.user_access (auth_user_id, status, signup_source)
  VALUES (NEW.id, 'pending', 'signup');
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();