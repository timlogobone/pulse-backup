CREATE OR REPLACE FUNCTION public.refresh_customer_rfv_summary(_account_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
 SET statement_timeout TO '300s'
AS $function$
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
      MAX(
        COALESCE(
          (eo.raw_data->'endereco'->>'cidade'),
          (eo.raw_data->'cliente'->>'cidade'),
          (eo.raw_data->'address'->>'city'),
          (eo.raw_data->'shipping_address'->>'city')
        )
      ) as city,
      MAX(
        COALESCE(
          (eo.raw_data->'endereco'->>'uf'),
          (eo.raw_data->'cliente'->>'uf'),
          (eo.raw_data->'address'->>'state'),
          (eo.raw_data->'shipping_address'->>'state')
        )
      ) as state,
      LEAST(
        MIN(eo.order_date),
        MIN(
          CASE 
            WHEN eo.raw_data->'customer'->>'created_at' IS NOT NULL 
            THEN (eo.raw_data->'customer'->>'created_at')::timestamp with time zone
            ELSE NULL
          END
        )
      ) as first_order_date,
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
      CASE 
        WHEN cd.days_since_last_order <= 30 THEN 5
        WHEN cd.days_since_last_order <= 60 THEN 4
        WHEN cd.days_since_last_order <= 90 THEN 3
        WHEN cd.days_since_last_order <= 180 THEN 2
        ELSE 1
      END as r_score,
      CASE 
        WHEN cd.total_orders >= 5 THEN 5
        WHEN cd.total_orders = 4 THEN 4
        WHEN cd.total_orders = 3 THEN 3
        WHEN cd.total_orders = 2 THEN 2
        ELSE 1
      END as f_score,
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
        WHEN sd.r_score >= 4 AND sd.f_score >= 4 AND sd.v_score >= 4 THEN 'vip'
        WHEN sd.r_score <= 2 AND sd.f_score >= 3 AND sd.v_score >= 3 THEN 'em_risco'
        WHEN sd.r_score = 1 AND sd.f_score >= 2 THEN 'perdido'
        WHEN sd.total_orders = 1 AND sd.days_since_last_order > 30 THEN 'one_timer_sumindo'
        WHEN sd.r_score >= 3 AND sd.f_score >= 2 THEN 'ativo_recorrente'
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
    first_order_date = EXCLUDED.first_order_date,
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
$function$;