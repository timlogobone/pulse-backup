-- Fix the security definer view issue by recreating with SECURITY INVOKER
DROP VIEW IF EXISTS public.monthly_kpi_summary;

CREATE VIEW public.monthly_kpi_summary 
WITH (security_invoker = true) AS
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