-- Create view to aggregate daily KPI data by month for planning comparisons
CREATE OR REPLACE VIEW public.monthly_kpi_summary AS
SELECT 
  account_id,
  EXTRACT(YEAR FROM date)::integer AS year,
  EXTRACT(MONTH FROM date)::integer AS month,
  SUM(revenue) AS revenue,
  SUM(spend) AS spend,
  SUM(sessions) AS sessions,
  SUM(orders_paid) AS orders_paid,
  SUM(orders_approved) AS orders_approved,
  CASE WHEN SUM(sessions) > 0 THEN SUM(orders_paid)::numeric / SUM(sessions) * 100 ELSE 0 END AS conv_rate,
  CASE WHEN SUM(orders_paid) > 0 THEN SUM(orders_approved)::numeric / SUM(orders_paid) * 100 ELSE 0 END AS approval_rate,
  CASE WHEN SUM(orders_approved) > 0 THEN SUM(revenue) / SUM(orders_approved) ELSE 0 END AS avg_ticket,
  CASE WHEN SUM(sessions) > 0 THEN SUM(spend) / SUM(sessions) ELSE 0 END AS cps,
  CASE WHEN SUM(spend) > 0 THEN SUM(revenue) / SUM(spend) ELSE 0 END AS roas
FROM public.kpi_daily
GROUP BY account_id, EXTRACT(YEAR FROM date), EXTRACT(MONTH FROM date);

-- Add RLS policy for the view (views inherit from base table but we need explicit policy)
-- Note: Views in PostgreSQL don't have their own RLS, they use the underlying table's RLS

-- Expand plan_month_targets with additional target columns
ALTER TABLE public.plan_month_targets 
  ADD COLUMN IF NOT EXISTS target_orders INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS target_sessions INTEGER DEFAULT 0;