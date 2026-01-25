-- Drop and recreate the monthly_kpi_summary view with correct calculations
DROP VIEW IF EXISTS public.monthly_kpi_summary;

CREATE VIEW public.monthly_kpi_summary AS
SELECT 
  account_id,
  EXTRACT(YEAR FROM date)::integer AS year,
  EXTRACT(MONTH FROM date)::integer AS month,
  SUM(COALESCE(revenue, 0)) AS revenue,
  -- INVESTIMENTO CORRIGIDO: soma dos canais de mídia
  SUM(COALESCE(spend_facebook, 0) + COALESCE(spend_google, 0) + COALESCE(spend_tiktok, 0)) AS spend,
  SUM(COALESCE(sessions, 0)) AS sessions,
  -- SESSÕES POR CANAL
  SUM(COALESCE(sessions_facebook, 0) + COALESCE(sessions_google, 0) + COALESCE(sessions_tiktok, 0)) AS sessions_media,
  SUM(COALESCE(sessions_organic, 0)) AS sessions_organic,
  -- PEDIDOS: prioriza orders_captured, depois orders_approved
  SUM(COALESCE(orders_captured, orders_approved, 0)) AS orders_approved,
  SUM(COALESCE(orders_paid, 0)) AS orders_paid,
  -- TAXA DE CONVERSÃO: orders_paid / sessions * 100
  CASE WHEN SUM(COALESCE(sessions, 0)) > 0 
    THEN SUM(COALESCE(orders_paid, 0))::numeric / SUM(COALESCE(sessions, 0)) * 100 
    ELSE 0 
  END AS conv_rate,
  -- TAXA DE APROVAÇÃO: orders_approved / orders_paid * 100
  CASE WHEN SUM(COALESCE(orders_paid, 0)) > 0 
    THEN SUM(COALESCE(orders_captured, orders_approved, 0))::numeric / SUM(COALESCE(orders_paid, 0)) * 100 
    ELSE 0 
  END AS approval_rate,
  -- TICKET MÉDIO: revenue / orders_approved
  CASE WHEN SUM(COALESCE(orders_captured, orders_approved, 0)) > 0 
    THEN SUM(COALESCE(revenue, 0)) / SUM(COALESCE(orders_captured, orders_approved, 0)) 
    ELSE 0 
  END AS avg_ticket,
  -- CPS GERAL: spend_total / sessions_total
  CASE WHEN SUM(COALESCE(sessions, 0)) > 0 
    THEN SUM(COALESCE(spend_facebook, 0) + COALESCE(spend_google, 0) + COALESCE(spend_tiktok, 0)) / SUM(COALESCE(sessions, 0)) 
    ELSE 0 
  END AS cps,
  -- CPS MÍDIA: spend_total / sessions_media
  CASE WHEN SUM(COALESCE(sessions_facebook, 0) + COALESCE(sessions_google, 0) + COALESCE(sessions_tiktok, 0)) > 0 
    THEN SUM(COALESCE(spend_facebook, 0) + COALESCE(spend_google, 0) + COALESCE(spend_tiktok, 0)) / SUM(COALESCE(sessions_facebook, 0) + COALESCE(sessions_google, 0) + COALESCE(sessions_tiktok, 0)) 
    ELSE 0 
  END AS cps_media,
  -- ROAS: revenue / spend_total
  CASE WHEN SUM(COALESCE(spend_facebook, 0) + COALESCE(spend_google, 0) + COALESCE(spend_tiktok, 0)) > 0 
    THEN SUM(COALESCE(revenue, 0)) / SUM(COALESCE(spend_facebook, 0) + COALESCE(spend_google, 0) + COALESCE(spend_tiktok, 0)) 
    ELSE 0 
  END AS roas
FROM public.kpi_daily
GROUP BY account_id, EXTRACT(YEAR FROM date), EXTRACT(MONTH FROM date);