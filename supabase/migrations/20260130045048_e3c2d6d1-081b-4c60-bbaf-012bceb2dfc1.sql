-- Table to store materialized customer RFV data for performance
CREATE TABLE public.customer_rfv_summary (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE,
  customer_email TEXT NOT NULL,
  customer_name TEXT,
  city TEXT,
  state TEXT,
  
  -- Timing metrics
  first_order_date TIMESTAMP WITH TIME ZONE NOT NULL,
  last_order_date TIMESTAMP WITH TIME ZONE NOT NULL,
  days_since_last_order INTEGER NOT NULL DEFAULT 0,
  
  -- Core RFV metrics
  total_orders INTEGER NOT NULL DEFAULT 1,
  total_revenue NUMERIC NOT NULL DEFAULT 0,
  avg_ticket NUMERIC NOT NULL DEFAULT 0,
  
  -- Time between orders (in days)
  time_to_2nd_order INTEGER,
  time_to_3rd_order INTEGER,
  time_to_4th_order INTEGER,
  
  -- RFV Scores (1-5 scale)
  r_score INTEGER NOT NULL DEFAULT 1,
  f_score INTEGER NOT NULL DEFAULT 1,
  v_score INTEGER NOT NULL DEFAULT 1,
  rfv_score TEXT, -- e.g., "5-4-3"
  
  -- Cluster assignment
  cluster TEXT NOT NULL DEFAULT 'novo',
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Unique constraint per account + email
  CONSTRAINT unique_customer_per_account UNIQUE (account_id, customer_email)
);

-- Index for performance
CREATE INDEX idx_customer_rfv_account ON public.customer_rfv_summary(account_id);
CREATE INDEX idx_customer_rfv_cluster ON public.customer_rfv_summary(account_id, cluster);
CREATE INDEX idx_customer_rfv_recency ON public.customer_rfv_summary(account_id, days_since_last_order);

-- Enable RLS
ALTER TABLE public.customer_rfv_summary ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Account members can read customer rfv" 
ON public.customer_rfv_summary 
FOR SELECT 
USING (can_access_account(account_id));

CREATE POLICY "Account members can manage customer rfv" 
ON public.customer_rfv_summary 
FOR ALL 
USING (can_access_account(account_id));

-- Trigger for updated_at
CREATE TRIGGER update_customer_rfv_updated_at
BEFORE UPDATE ON public.customer_rfv_summary
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Function to refresh customer RFV summary for an account
CREATE OR REPLACE FUNCTION public.refresh_customer_rfv_summary(_account_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customers_count INTEGER := 0;
  v_max_r INTEGER;
  v_max_f INTEGER;
  v_max_v NUMERIC;
BEGIN
  -- Calculate max values for scoring
  SELECT 
    COALESCE(MAX(EXTRACT(DAY FROM (now() - last_order_date))), 1),
    COALESCE(MAX(total_orders), 1),
    COALESCE(MAX(total_revenue), 1)
  INTO v_max_r, v_max_f, v_max_v
  FROM (
    SELECT 
      customer_email,
      MAX(order_date) as last_order_date,
      COUNT(*) as total_orders,
      SUM(total) as total_revenue
    FROM ecommerce_orders
    WHERE account_id = _account_id 
      AND is_paid = true 
      AND customer_email IS NOT NULL
      AND customer_email != ''
    GROUP BY customer_email
  ) sub;

  -- Upsert customer data with RFV calculation
  WITH customer_data AS (
    SELECT 
      eo.customer_email,
      MAX(eo.customer_name) as customer_name,
      MAX((eo.raw_data->'endereco'->>'cidade')::text) as city,
      MAX((eo.raw_data->'endereco'->>'uf')::text) as state,
      MIN(eo.order_date) as first_order_date,
      MAX(eo.order_date) as last_order_date,
      EXTRACT(DAY FROM (now() - MAX(eo.order_date)))::INTEGER as days_since_last_order,
      COUNT(*)::INTEGER as total_orders,
      SUM(eo.total)::NUMERIC as total_revenue,
      (SUM(eo.total) / NULLIF(COUNT(*), 0))::NUMERIC as avg_ticket
    FROM ecommerce_orders eo
    WHERE eo.account_id = _account_id 
      AND eo.is_paid = true 
      AND eo.customer_email IS NOT NULL
      AND eo.customer_email != ''
    GROUP BY eo.customer_email
  ),
  order_times AS (
    SELECT 
      customer_email,
      order_date,
      ROW_NUMBER() OVER (PARTITION BY customer_email ORDER BY order_date) as order_num,
      LAG(order_date) OVER (PARTITION BY customer_email ORDER BY order_date) as prev_order_date
    FROM ecommerce_orders
    WHERE account_id = _account_id 
      AND is_paid = true 
      AND customer_email IS NOT NULL
      AND customer_email != ''
  ),
  time_gaps AS (
    SELECT 
      customer_email,
      MAX(CASE WHEN order_num = 2 THEN EXTRACT(DAY FROM (order_date - prev_order_date))::INTEGER END) as time_to_2nd,
      MAX(CASE WHEN order_num = 3 THEN EXTRACT(DAY FROM (order_date - prev_order_date))::INTEGER END) as time_to_3rd,
      MAX(CASE WHEN order_num = 4 THEN EXTRACT(DAY FROM (order_date - prev_order_date))::INTEGER END) as time_to_4th
    FROM order_times
    WHERE order_num IN (2, 3, 4)
    GROUP BY customer_email
  ),
  scored_data AS (
    SELECT 
      cd.*,
      tg.time_to_2nd,
      tg.time_to_3rd,
      tg.time_to_4th,
      -- R Score (inverted - lower days = higher score)
      CASE 
        WHEN cd.days_since_last_order <= 30 THEN 5
        WHEN cd.days_since_last_order <= 60 THEN 4
        WHEN cd.days_since_last_order <= 90 THEN 3
        WHEN cd.days_since_last_order <= 180 THEN 2
        ELSE 1
      END as r_score,
      -- F Score
      CASE 
        WHEN cd.total_orders >= 5 THEN 5
        WHEN cd.total_orders = 4 THEN 4
        WHEN cd.total_orders = 3 THEN 3
        WHEN cd.total_orders = 2 THEN 2
        ELSE 1
      END as f_score,
      -- V Score (using percentile-based approach)
      CASE 
        WHEN cd.total_revenue >= v_max_v * 0.8 THEN 5
        WHEN cd.total_revenue >= v_max_v * 0.6 THEN 4
        WHEN cd.total_revenue >= v_max_v * 0.4 THEN 3
        WHEN cd.total_revenue >= v_max_v * 0.2 THEN 2
        ELSE 1
      END as v_score
    FROM customer_data cd
    LEFT JOIN time_gaps tg ON tg.customer_email = cd.customer_email
  ),
  clustered_data AS (
    SELECT 
      sd.*,
      sd.r_score || '-' || sd.f_score || '-' || sd.v_score as rfv_score,
      CASE
        -- VIP: High in all dimensions
        WHEN sd.r_score >= 4 AND sd.f_score >= 4 AND sd.v_score >= 4 THEN 'vip'
        -- Em risco: Was good but recency dropping
        WHEN sd.r_score <= 2 AND sd.f_score >= 3 AND sd.v_score >= 3 THEN 'em_risco'
        -- Perdido: Low recency, had some purchases
        WHEN sd.r_score = 1 AND sd.f_score >= 2 THEN 'perdido'
        -- One-timer sumindo: 1 purchase, low recency
        WHEN sd.total_orders = 1 AND sd.days_since_last_order > 30 THEN 'one_timer_sumindo'
        -- Ativo recorrente: Good recency and frequency
        WHEN sd.r_score >= 3 AND sd.f_score >= 2 THEN 'ativo_recorrente'
        -- Novo: Recent first purchase
        WHEN sd.total_orders = 1 AND sd.days_since_last_order <= 30 THEN 'novo'
        ELSE 'outros'
      END as cluster
    FROM scored_data sd
  )
  INSERT INTO customer_rfv_summary (
    account_id, customer_email, customer_name, city, state,
    first_order_date, last_order_date, days_since_last_order,
    total_orders, total_revenue, avg_ticket,
    time_to_2nd_order, time_to_3rd_order, time_to_4th_order,
    r_score, f_score, v_score, rfv_score, cluster
  )
  SELECT 
    _account_id, customer_email, customer_name, city, state,
    first_order_date, last_order_date, days_since_last_order,
    total_orders, total_revenue, ROUND(avg_ticket, 2),
    time_to_2nd, time_to_3rd, time_to_4th,
    r_score, f_score, v_score, rfv_score, cluster
  FROM clustered_data
  ON CONFLICT (account_id, customer_email) 
  DO UPDATE SET
    customer_name = EXCLUDED.customer_name,
    city = EXCLUDED.city,
    state = EXCLUDED.state,
    last_order_date = EXCLUDED.last_order_date,
    days_since_last_order = EXCLUDED.days_since_last_order,
    total_orders = EXCLUDED.total_orders,
    total_revenue = EXCLUDED.total_revenue,
    avg_ticket = EXCLUDED.avg_ticket,
    time_to_2nd_order = EXCLUDED.time_to_2nd_order,
    time_to_3rd_order = EXCLUDED.time_to_3rd_order,
    time_to_4th_order = EXCLUDED.time_to_4th_order,
    r_score = EXCLUDED.r_score,
    f_score = EXCLUDED.f_score,
    v_score = EXCLUDED.v_score,
    rfv_score = EXCLUDED.rfv_score,
    cluster = EXCLUDED.cluster,
    updated_at = now();

  GET DIAGNOSTICS v_customers_count = ROW_COUNT;

  RETURN jsonb_build_object(
    'success', true,
    'customers_processed', v_customers_count,
    'account_id', _account_id,
    'refreshed_at', now()
  );
END;
$$;

-- Cohort summary table for monthly cohort analysis
CREATE TABLE public.customer_cohort_summary (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE,
  cohort_month DATE NOT NULL, -- First day of cohort month
  
  -- Cohort metrics
  acquired_customers INTEGER NOT NULL DEFAULT 0,
  repurchase_30d_count INTEGER NOT NULL DEFAULT 0,
  repurchase_60d_count INTEGER NOT NULL DEFAULT 0,
  repurchase_90d_count INTEGER NOT NULL DEFAULT 0,
  cohort_revenue NUMERIC NOT NULL DEFAULT 0,
  cohort_aov NUMERIC NOT NULL DEFAULT 0,
  
  -- Calculated rates
  repurchase_30d_rate NUMERIC,
  repurchase_60d_rate NUMERIC,
  repurchase_90d_rate NUMERIC,
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  CONSTRAINT unique_cohort_per_account UNIQUE (account_id, cohort_month)
);

-- Enable RLS
ALTER TABLE public.customer_cohort_summary ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Account members can read cohort summary" 
ON public.customer_cohort_summary 
FOR SELECT 
USING (can_access_account(account_id));

CREATE POLICY "Account members can manage cohort summary" 
ON public.customer_cohort_summary 
FOR ALL 
USING (can_access_account(account_id));

-- Trigger for updated_at
CREATE TRIGGER update_customer_cohort_updated_at
BEFORE UPDATE ON public.customer_cohort_summary
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Function to refresh cohort summary
CREATE OR REPLACE FUNCTION public.refresh_customer_cohort_summary(_account_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cohorts_count INTEGER := 0;
BEGIN
  WITH first_orders AS (
    SELECT 
      customer_email,
      MIN(order_date) as first_order_date,
      DATE_TRUNC('month', MIN(order_date))::DATE as cohort_month
    FROM ecommerce_orders
    WHERE account_id = _account_id 
      AND is_paid = true 
      AND customer_email IS NOT NULL
      AND customer_email != ''
    GROUP BY customer_email
  ),
  all_orders AS (
    SELECT 
      eo.customer_email,
      eo.order_date,
      eo.total,
      fo.first_order_date,
      fo.cohort_month,
      EXTRACT(DAY FROM (eo.order_date - fo.first_order_date))::INTEGER as days_since_first
    FROM ecommerce_orders eo
    JOIN first_orders fo ON fo.customer_email = eo.customer_email
    WHERE eo.account_id = _account_id AND eo.is_paid = true
  ),
  cohort_stats AS (
    SELECT 
      cohort_month,
      COUNT(DISTINCT customer_email) as acquired_customers,
      COUNT(DISTINCT CASE WHEN days_since_first > 0 AND days_since_first <= 30 THEN customer_email END) as repurchase_30d,
      COUNT(DISTINCT CASE WHEN days_since_first > 0 AND days_since_first <= 60 THEN customer_email END) as repurchase_60d,
      COUNT(DISTINCT CASE WHEN days_since_first > 0 AND days_since_first <= 90 THEN customer_email END) as repurchase_90d,
      SUM(total) as cohort_revenue,
      AVG(total) as cohort_aov
    FROM all_orders
    GROUP BY cohort_month
  )
  INSERT INTO customer_cohort_summary (
    account_id, cohort_month, acquired_customers,
    repurchase_30d_count, repurchase_60d_count, repurchase_90d_count,
    cohort_revenue, cohort_aov,
    repurchase_30d_rate, repurchase_60d_rate, repurchase_90d_rate
  )
  SELECT 
    _account_id,
    cohort_month,
    acquired_customers,
    repurchase_30d,
    repurchase_60d,
    repurchase_90d,
    ROUND(cohort_revenue, 2),
    ROUND(cohort_aov, 2),
    ROUND((repurchase_30d::NUMERIC / NULLIF(acquired_customers, 0)) * 100, 2),
    ROUND((repurchase_60d::NUMERIC / NULLIF(acquired_customers, 0)) * 100, 2),
    ROUND((repurchase_90d::NUMERIC / NULLIF(acquired_customers, 0)) * 100, 2)
  FROM cohort_stats
  ON CONFLICT (account_id, cohort_month)
  DO UPDATE SET
    acquired_customers = EXCLUDED.acquired_customers,
    repurchase_30d_count = EXCLUDED.repurchase_30d_count,
    repurchase_60d_count = EXCLUDED.repurchase_60d_count,
    repurchase_90d_count = EXCLUDED.repurchase_90d_count,
    cohort_revenue = EXCLUDED.cohort_revenue,
    cohort_aov = EXCLUDED.cohort_aov,
    repurchase_30d_rate = EXCLUDED.repurchase_30d_rate,
    repurchase_60d_rate = EXCLUDED.repurchase_60d_rate,
    repurchase_90d_rate = EXCLUDED.repurchase_90d_rate,
    updated_at = now();

  GET DIAGNOSTICS v_cohorts_count = ROW_COUNT;

  RETURN jsonb_build_object(
    'success', true,
    'cohorts_processed', v_cohorts_count,
    'account_id', _account_id,
    'refreshed_at', now()
  );
END;
$$;