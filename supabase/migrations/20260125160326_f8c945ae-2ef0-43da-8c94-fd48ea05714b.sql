-- Add revenue_captured column to kpi_daily for capturing all orders (paid + pending)
ALTER TABLE public.kpi_daily
ADD COLUMN IF NOT EXISTS revenue_captured NUMERIC DEFAULT 0;

-- Add comment for clarity
COMMENT ON COLUMN public.kpi_daily.revenue_captured IS 'Revenue from ALL orders (paid + pending). revenue column stores only billed/paid orders.';
COMMENT ON COLUMN public.kpi_daily.orders_captured IS 'Count of ALL orders (paid + pending). orders_paid stores only billed orders.';

-- Update monthly_kpi_summary view to include proper captured vs billed calculations
CREATE OR REPLACE VIEW public.monthly_kpi_summary AS
SELECT 
  kd.account_id,
  EXTRACT(YEAR FROM kd.date)::integer AS year,
  EXTRACT(MONTH FROM kd.date)::integer AS month,
  
  -- REVENUE: Faturada (paid) vs Captada (all orders)
  SUM(COALESCE(kd.revenue, 0)) AS revenue,
  SUM(COALESCE(kd.revenue_captured, kd.revenue, 0)) AS revenue_captured,
  
  -- SPEND
  SUM(COALESCE(kd.spend_facebook, 0) + COALESCE(kd.spend_google, 0) + COALESCE(kd.spend_tiktok, 0)) AS spend,
  
  -- SESSIONS
  SUM(COALESCE(kd.sessions, 0)) AS sessions,
  SUM(COALESCE(kd.sessions_facebook, 0) + COALESCE(kd.sessions_google, 0) + COALESCE(kd.sessions_tiktok, 0)) AS sessions_media,
  SUM(COALESCE(kd.sessions_organic, 0)) AS sessions_organic,
  
  -- ORDERS: Captados (all) vs Pagos (billed)
  SUM(COALESCE(kd.orders_captured, kd.orders_paid, 0)) AS orders_captured,
  SUM(COALESCE(kd.orders_paid, 0)) AS orders_paid,
  SUM(COALESCE(kd.orders_approved, kd.orders_paid, 0)) AS orders_approved,
  
  -- DATA COVERAGE
  COUNT(CASE WHEN kd.revenue > 0 OR kd.orders_paid > 0 THEN 1 END)::integer AS days_with_data,
  MAX(EXTRACT(DAY FROM kd.date))::integer AS last_day_with_data,
  
  -- CALCULATED METRICS
  -- Conversion Rate = orders_captured / sessions
  CASE WHEN SUM(COALESCE(kd.sessions, 0)) > 0 
    THEN SUM(COALESCE(kd.orders_captured, kd.orders_paid, 0))::numeric / SUM(kd.sessions) * 100 
    ELSE 0 
  END AS conv_rate,
  
  -- Approval Rate = orders_paid / orders_captured (billed / captured)
  CASE WHEN SUM(COALESCE(kd.orders_captured, kd.orders_paid, 0)) > 0 
    THEN SUM(COALESCE(kd.orders_paid, 0))::numeric / SUM(COALESCE(kd.orders_captured, kd.orders_paid, 0)) * 100 
    ELSE 100 
  END AS approval_rate,
  
  -- Average Ticket = revenue / orders_paid
  CASE WHEN SUM(COALESCE(kd.orders_paid, 0)) > 0 
    THEN SUM(COALESCE(kd.revenue, 0)) / SUM(kd.orders_paid) 
    ELSE 0 
  END AS avg_ticket,
  
  -- CPS = spend / sessions (general)
  CASE WHEN SUM(COALESCE(kd.sessions, 0)) > 0 
    THEN SUM(COALESCE(kd.spend_facebook, 0) + COALESCE(kd.spend_google, 0) + COALESCE(kd.spend_tiktok, 0)) / SUM(kd.sessions) 
    ELSE 0 
  END AS cps,
  
  -- CPS Media = spend / sessions_media
  CASE WHEN SUM(COALESCE(kd.sessions_facebook, 0) + COALESCE(kd.sessions_google, 0) + COALESCE(kd.sessions_tiktok, 0)) > 0 
    THEN SUM(COALESCE(kd.spend_facebook, 0) + COALESCE(kd.spend_google, 0) + COALESCE(kd.spend_tiktok, 0)) / 
         SUM(COALESCE(kd.sessions_facebook, 0) + COALESCE(kd.sessions_google, 0) + COALESCE(kd.sessions_tiktok, 0))
    ELSE 0 
  END AS cps_media,
  
  -- ROAS = revenue / spend
  CASE WHEN SUM(COALESCE(kd.spend_facebook, 0) + COALESCE(kd.spend_google, 0) + COALESCE(kd.spend_tiktok, 0)) > 0 
    THEN SUM(COALESCE(kd.revenue, 0)) / SUM(COALESCE(kd.spend_facebook, 0) + COALESCE(kd.spend_google, 0) + COALESCE(kd.spend_tiktok, 0))
    ELSE 0 
  END AS roas
  
FROM public.kpi_daily kd
GROUP BY kd.account_id, EXTRACT(YEAR FROM kd.date), EXTRACT(MONTH FROM kd.date);