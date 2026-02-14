
-- ============================
-- 1. Feature Flags table
-- ============================
CREATE TABLE public.feature_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  label text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'module',
  is_enabled boolean NOT NULL DEFAULT true,
  applies_to text NOT NULL DEFAULT 'all', -- 'all', 'plan:starter', 'plan:growth', etc.
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read feature flags"
ON public.feature_flags FOR SELECT
USING (true);

CREATE POLICY "Superadmin can manage feature flags"
ON public.feature_flags FOR ALL
USING (is_superadmin());

-- ============================
-- 2. Audit log table
-- ============================
CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_auth_user_id uuid NOT NULL,
  actor_email text,
  action text NOT NULL,
  target_type text, -- 'org', 'account', 'user', 'plan', 'feature_flag'
  target_id text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Superadmin can read audit log"
ON public.audit_log FOR SELECT
USING (is_superadmin());

CREATE POLICY "Superadmin can insert audit log"
ON public.audit_log FOR INSERT
WITH CHECK (is_superadmin());

-- ============================
-- 3. Seed plans: Starter, Growth, Scale
-- ============================
INSERT INTO public.plans (name, price_monthly, is_active, features, limits) VALUES
(
  'Starter',
  0,
  true,
  '{"daily": true, "month": true, "year": true, "orders": true, "products": true, "customers": false, "creative_radar": false, "regional_ads": false, "cohort": false, "retention": false, "planning": false, "forecast": false, "projections": false, "insights": false, "correlations": false, "social": false, "fees": false, "tasks": true}'::jsonb,
  '{"max_accounts": 1, "max_members": 2, "max_orders": 5000}'::jsonb
),
(
  'Growth',
  297,
  true,
  '{"daily": true, "month": true, "year": true, "orders": true, "products": true, "customers": true, "creative_radar": true, "regional_ads": true, "cohort": true, "retention": true, "planning": true, "forecast": true, "projections": false, "insights": true, "correlations": true, "social": true, "fees": true, "tasks": true}'::jsonb,
  '{"max_accounts": 3, "max_members": 5, "max_orders": 50000}'::jsonb
),
(
  'Scale',
  597,
  true,
  '{"daily": true, "month": true, "year": true, "orders": true, "products": true, "customers": true, "creative_radar": true, "regional_ads": true, "cohort": true, "retention": true, "planning": true, "forecast": true, "projections": true, "insights": true, "correlations": true, "social": true, "fees": true, "tasks": true}'::jsonb,
  '{"max_accounts": 10, "max_members": 20, "max_orders": -1}'::jsonb
)
ON CONFLICT DO NOTHING;

-- ============================
-- 4. Seed feature flags (modules + AI)
-- ============================
INSERT INTO public.feature_flags (key, label, description, category) VALUES
-- Modules
('module_daily', 'Painel Diário', 'Acessar painel diário de KPIs', 'module'),
('module_month', 'Resumo Mensal', 'Acessar resumo mensal', 'module'),
('module_year', 'Resumo Anual', 'Acessar resumo anual', 'module'),
('module_customers', 'Clientes / RFV', 'Análise de clientes e segmentação RFV', 'module'),
('module_creative_radar', 'Radar de Criativos', 'Análise de criativos de ads', 'module'),
('module_regional_ads', 'Ads Regionais', 'Performance regional de anúncios', 'module'),
('module_cohort', 'Cohort', 'Análise de cohort de clientes', 'module'),
('module_retention', 'Retenção', 'Análise de retenção de clientes', 'module'),
('module_planning', 'Planejamento', 'Planejamento anual e mensal', 'module'),
('module_forecast', 'Forecast', 'Previsões de receita', 'module'),
('module_projections', 'Projeções', 'Simulador de projeções', 'module'),
('module_orders', 'Pedidos', 'Lista e análise de pedidos', 'module'),
('module_products', 'Produtos', 'Análise de produtos', 'module'),
('module_shipping', 'Frete', 'Análise de frete', 'module'),
('module_coupons', 'Cupons', 'Análise de cupons', 'module'),
('module_fees', 'Taxas', 'Configuração de taxas de pagamento', 'module'),
('module_social', 'Social Consulting', 'Consultoria de redes sociais', 'module'),
('module_tasks', 'Tarefas', 'Gestão de tarefas', 'module'),
-- AI features
('ai_insights', 'Feed de Insights IA', 'Insights automáticos gerados por IA', 'ai'),
('ai_correlations', 'Correlações IA', 'Análise de correlações por IA', 'ai'),
('ai_daily_insights', 'Insights Diários IA', 'Resumo diário gerado por IA', 'ai'),
('ai_creative_insights', 'Insights de Criativos IA', 'Análise de criativos por IA', 'ai'),
('ai_planning_insights', 'Insights de Planejamento IA', 'Sugestões de planejamento por IA', 'ai'),
('ai_customer_insights', 'Insights de Clientes IA', 'Análise cognitiva de clientes', 'ai'),
('ai_social_insights', 'Insights Social IA', 'Análise social por IA', 'ai'),
('ai_fees_insights', 'Insights de Taxas IA', 'Análise de taxas por IA', 'ai')
ON CONFLICT (key) DO NOTHING;

-- ============================
-- 5. Add impersonation tracking columns to user_access
-- ============================
ALTER TABLE public.user_access 
ADD COLUMN IF NOT EXISTS impersonated_by uuid,
ADD COLUMN IF NOT EXISTS impersonated_at timestamptz;
