-- Add revenue_products_captured column to kpi_daily
ALTER TABLE public.kpi_daily
ADD COLUMN IF NOT EXISTS revenue_products_captured NUMERIC DEFAULT 0;

-- Drop and recreate the monthly_kpi_summary view with proper column calculations
DROP VIEW IF EXISTS public.monthly_kpi_summary;

CREATE VIEW public.monthly_kpi_summary AS
SELECT 
  account_id,
  EXTRACT(YEAR FROM date)::integer AS year,
  EXTRACT(MONTH FROM date)::integer AS month,
  
  -- Revenue
  SUM(COALESCE(revenue, 0)) AS revenue,
  SUM(COALESCE(revenue_captured, 0)) AS revenue_captured,
  
  -- Orders - captured includes ALL orders, paid includes only billed/paid
  SUM(COALESCE(orders_captured, 0)) AS orders_captured,
  SUM(COALESCE(orders_paid, 0)) AS orders_paid,
  SUM(COALESCE(orders_approved, 0)) AS orders_approved,
  
  -- Sessions
  SUM(COALESCE(sessions, 0)) AS sessions,
  SUM(COALESCE(sessions_facebook, 0) + COALESCE(sessions_google, 0) + COALESCE(sessions_tiktok, 0)) AS sessions_media,
  SUM(COALESCE(sessions_organic, 0)) AS sessions_organic,
  
  -- Spend
  SUM(COALESCE(spend_facebook, 0) + COALESCE(spend_google, 0) + COALESCE(spend_tiktok, 0)) AS spend,
  
  -- Calculated Metrics
  -- Approval Rate: orders_paid / orders_captured * 100
  CASE 
    WHEN SUM(COALESCE(orders_captured, 0)) > 0 
    THEN (SUM(COALESCE(orders_paid, 0))::numeric / SUM(COALESCE(orders_captured, 0))) * 100
    ELSE NULL
  END AS approval_rate,
  
  -- Conversion Rate: orders_paid / sessions * 100
  CASE 
    WHEN SUM(COALESCE(sessions, 0)) > 0 
    THEN (SUM(COALESCE(orders_paid, 0))::numeric / SUM(COALESCE(sessions, 0))) * 100
    ELSE NULL
  END AS conv_rate,
  
  -- Average Ticket: revenue / orders_paid
  CASE 
    WHEN SUM(COALESCE(orders_paid, 0)) > 0 
    THEN SUM(COALESCE(revenue, 0)) / SUM(COALESCE(orders_paid, 0))
    ELSE NULL
  END AS avg_ticket,
  
  -- ROAS: revenue / spend
  CASE 
    WHEN SUM(COALESCE(spend_facebook, 0) + COALESCE(spend_google, 0) + COALESCE(spend_tiktok, 0)) > 0 
    THEN SUM(COALESCE(revenue, 0)) / SUM(COALESCE(spend_facebook, 0) + COALESCE(spend_google, 0) + COALESCE(spend_tiktok, 0))
    ELSE NULL
  END AS roas,
  
  -- CPS Geral: spend / sessions
  CASE 
    WHEN SUM(COALESCE(sessions, 0)) > 0 
    THEN SUM(COALESCE(spend_facebook, 0) + COALESCE(spend_google, 0) + COALESCE(spend_tiktok, 0)) / SUM(COALESCE(sessions, 0))
    ELSE NULL
  END AS cps,
  
  -- CPS Mídia: spend / sessions_media
  CASE 
    WHEN SUM(COALESCE(sessions_facebook, 0) + COALESCE(sessions_google, 0) + COALESCE(sessions_tiktok, 0)) > 0 
    THEN SUM(COALESCE(spend_facebook, 0) + COALESCE(spend_google, 0) + COALESCE(spend_tiktok, 0)) / SUM(COALESCE(sessions_facebook, 0) + COALESCE(sessions_google, 0) + COALESCE(sessions_tiktok, 0))
    ELSE NULL
  END AS cps_media,
  
  -- Days with data
  COUNT(CASE WHEN COALESCE(revenue, 0) > 0 OR COALESCE(orders_paid, 0) > 0 THEN 1 END)::integer AS days_with_data,
  MAX(EXTRACT(DAY FROM date))::integer AS last_day_with_data
  
FROM public.kpi_daily
GROUP BY account_id, EXTRACT(YEAR FROM date), EXTRACT(MONTH FROM date);