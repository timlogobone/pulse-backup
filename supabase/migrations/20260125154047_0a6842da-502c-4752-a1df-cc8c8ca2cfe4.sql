-- Recriar view monthly_kpi_summary com estrutura de receita correta e campos para pró-rata
DROP VIEW IF EXISTS public.monthly_kpi_summary;

CREATE VIEW public.monthly_kpi_summary AS
SELECT 
  account_id,
  EXTRACT(YEAR FROM date)::integer AS year,
  EXTRACT(MONTH FROM date)::integer AS month,
  
  -- RECEITA FATURADA (pedidos pagos)
  SUM(revenue) AS revenue,
  
  -- RECEITA CAPTADA = orders_captured × avg_ticket (estimada)
  CASE 
    WHEN SUM(COALESCE(orders_paid, 0)) > 0 
    THEN SUM(COALESCE(orders_captured, orders_approved, 0)) * (SUM(revenue) / NULLIF(SUM(COALESCE(orders_paid, 0)), 0))
    ELSE SUM(revenue)
  END AS revenue_captured,
  
  -- INVESTIMENTO (soma dos canais de mídia)
  SUM(COALESCE(spend_facebook, 0) + COALESCE(spend_google, 0) + COALESCE(spend_tiktok, 0)) AS spend,
  
  -- SESSÕES
  SUM(sessions) AS sessions,
  SUM(COALESCE(sessions_facebook, 0) + COALESCE(sessions_google, 0) + COALESCE(sessions_tiktok, 0)) AS sessions_media,
  SUM(COALESCE(sessions_organic, 0)) AS sessions_organic,
  
  -- PEDIDOS
  SUM(COALESCE(orders_captured, orders_approved, 0)) AS orders_captured,
  SUM(COALESCE(orders_paid, 0)) AS orders_paid,
  -- Manter compatibilidade
  SUM(COALESCE(orders_paid, 0)) AS orders_approved,
  
  -- DIAS COM DADOS (para cálculo pró-rata)
  COUNT(CASE WHEN revenue > 0 OR orders_captured > 0 OR orders_paid > 0 OR sessions > 0 THEN 1 END)::integer AS days_with_data,
  MAX(EXTRACT(DAY FROM date))::integer AS last_day_with_data,
  
  -- TAXA DE CONVERSÃO = orders_captured / sessions
  CASE WHEN SUM(sessions) > 0 
    THEN SUM(COALESCE(orders_captured, orders_approved, 0))::numeric / SUM(sessions) * 100 
    ELSE 0 
  END AS conv_rate,
  
  -- % APROVAÇÃO = orders_paid / orders_captured (Receita Faturada / Receita Captada)
  CASE WHEN SUM(COALESCE(orders_captured, orders_approved, 0)) > 0 
    THEN SUM(COALESCE(orders_paid, 0))::numeric / SUM(COALESCE(orders_captured, orders_approved, 0)) * 100 
    ELSE 0 
  END AS approval_rate,
  
  -- TICKET MÉDIO = revenue / orders_paid
  CASE WHEN SUM(COALESCE(orders_paid, 0)) > 0 
    THEN SUM(revenue) / SUM(COALESCE(orders_paid, 0)) 
    ELSE 0 
  END AS avg_ticket,
  
  -- CPS GERAL = spend / sessions
  CASE WHEN SUM(sessions) > 0 
    THEN SUM(COALESCE(spend_facebook, 0) + COALESCE(spend_google, 0) + COALESCE(spend_tiktok, 0)) / SUM(sessions) 
    ELSE 0 
  END AS cps,
  
  -- CPS MÍDIA = spend / sessions_media
  CASE WHEN SUM(COALESCE(sessions_facebook, 0) + COALESCE(sessions_google, 0) + COALESCE(sessions_tiktok, 0)) > 0 
    THEN SUM(COALESCE(spend_facebook, 0) + COALESCE(spend_google, 0) + COALESCE(spend_tiktok, 0)) / 
         SUM(COALESCE(sessions_facebook, 0) + COALESCE(sessions_google, 0) + COALESCE(sessions_tiktok, 0))
    ELSE 0 
  END AS cps_media,
  
  -- ROAS = revenue / spend
  CASE WHEN SUM(COALESCE(spend_facebook, 0) + COALESCE(spend_google, 0) + COALESCE(spend_tiktok, 0)) > 0 
    THEN SUM(revenue) / SUM(COALESCE(spend_facebook, 0) + COALESCE(spend_google, 0) + COALESCE(spend_tiktok, 0))
    ELSE 0 
  END AS roas

FROM public.kpi_daily
GROUP BY account_id, EXTRACT(YEAR FROM date), EXTRACT(MONTH FROM date);