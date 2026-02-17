
CREATE OR REPLACE FUNCTION public.get_shipping_analysis(_account_id uuid, _start_date timestamptz, _end_date timestamptz)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_result jsonb;
  v_prev_start timestamptz;
  v_prev_end timestamptz;
  v_period_days integer;
BEGIN
  IF NOT can_access_account(_account_id) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  -- Calculate previous period for MoM
  v_period_days := EXTRACT(DAY FROM (_end_date - _start_date))::integer + 1;
  v_prev_end := _start_date - interval '1 day';
  v_prev_start := v_prev_end - (v_period_days || ' days')::interval + interval '1 day';

  WITH orders_base AS (
    SELECT 
      eo.subtotal, eo.shipping, eo.total, eo.discount, eo.customer_email,
      eo.order_date::date as order_day,
      UPPER(COALESCE(crfv.state, 'N/A')) as state
    FROM ecommerce_orders eo
    LEFT JOIN customer_rfv_summary crfv 
      ON crfv.account_id = eo.account_id AND crfv.customer_email = eo.customer_email
    WHERE eo.account_id = _account_id
      AND eo.order_date >= _start_date AND eo.order_date <= _end_date
      AND eo.is_paid = true
  ),
  -- Previous period orders
  prev_orders AS (
    SELECT 
      eo.subtotal, eo.shipping, eo.total, eo.discount
    FROM ecommerce_orders eo
    WHERE eo.account_id = _account_id
      AND eo.order_date >= v_prev_start AND eo.order_date <= v_prev_end
      AND eo.is_paid = true
  ),
  prev_metrics AS (
    SELECT
      COUNT(*) as total_orders,
      COALESCE(SUM(subtotal), 0) as total_revenue,
      COALESCE(SUM(shipping), 0) as total_shipping,
      COUNT(*) FILTER (WHERE shipping = 0) as free_shipping_count,
      COUNT(*) FILTER (WHERE shipping > 0) as paid_shipping_count,
      COALESCE(SUM(shipping) FILTER (WHERE shipping > 0), 0) as paid_shipping_total,
      COALESCE(SUM(subtotal) FILTER (WHERE shipping = 0), 0) as free_revenue,
      COALESCE(SUM(subtotal) FILTER (WHERE shipping > 0), 0) as paid_revenue
    FROM prev_orders
  ),
  -- Daily series
  daily_series AS (
    SELECT
      order_day as day,
      COUNT(*) as orders,
      COALESCE(SUM(subtotal), 0) as revenue,
      COALESCE(SUM(shipping), 0) as total_shipping,
      COALESCE(AVG(shipping) FILTER (WHERE shipping > 0), 0) as avg_shipping_paid,
      COUNT(*) FILTER (WHERE shipping = 0) as free_count
    FROM orders_base
    GROUP BY order_day
    ORDER BY order_day
  ),
  daily_json AS (
    SELECT jsonb_agg(
      jsonb_build_object(
        'day', day,
        'orders', orders,
        'revenue', ROUND(revenue::numeric, 2),
        'totalShipping', ROUND(total_shipping::numeric, 2),
        'avgShippingPaid', ROUND(avg_shipping_paid::numeric, 2),
        'freeCount', free_count,
        'shippingRatio', ROUND(((total_shipping / NULLIF(revenue, 0)) * 100)::numeric, 1)
      )
    ) as val FROM daily_series
  ),
  -- Global metrics
  global_metrics AS (
    SELECT
      COUNT(*) as total_orders,
      COALESCE(SUM(subtotal), 0) as total_revenue,
      COALESCE(SUM(shipping), 0) as total_shipping,
      COUNT(*) FILTER (WHERE shipping = 0) as free_shipping_count,
      COUNT(*) FILTER (WHERE shipping > 0) as paid_shipping_count,
      COALESCE(SUM(shipping) FILTER (WHERE shipping > 0), 0) as paid_shipping_total,
      COALESCE(SUM(subtotal) FILTER (WHERE shipping = 0), 0) as free_revenue,
      COALESCE(SUM(subtotal) FILTER (WHERE shipping > 0), 0) as paid_revenue
    FROM orders_base
  ),
  -- By state
  state_agg AS (
    SELECT
      state,
      COUNT(*) as orders,
      COALESCE(SUM(subtotal), 0) as revenue,
      COALESCE(SUM(shipping), 0) as total_shipping,
      COALESCE(SUM(discount), 0) as total_discount,
      COUNT(*) FILTER (WHERE shipping = 0) as free_shipping_count,
      COALESCE(AVG(subtotal), 0) as avg_ticket
    FROM orders_base
    WHERE state != 'N/A'
    GROUP BY state
    ORDER BY COUNT(*) DESC
  ),
  by_state_json AS (
    SELECT jsonb_agg(
      jsonb_build_object(
        'state', state,
        'orders', orders,
        'revenue', ROUND(revenue::numeric, 2),
        'totalShipping', ROUND(total_shipping::numeric, 2),
        'avgShipping', ROUND((total_shipping / NULLIF(orders, 0))::numeric, 2),
        'freeShippingCount', free_shipping_count,
        'freeShippingPct', ROUND(((free_shipping_count::numeric / NULLIF(orders, 0)) * 100)::numeric, 1),
        'shippingRevenueRatio', ROUND(((total_shipping / NULLIF(revenue, 0)) * 100)::numeric, 1),
        'avgTicket', ROUND(avg_ticket::numeric, 2),
        'netRevenue', ROUND((revenue - total_shipping - total_discount)::numeric, 2),
        'profitMarginPct', ROUND((((revenue - total_shipping - total_discount) / NULLIF(revenue, 0)) * 100)::numeric, 1),
        'totalDiscount', ROUND(total_discount::numeric, 2)
      )
    ) as val FROM state_agg
  ),
  -- Distribution
  dist AS (
    SELECT
      CASE
        WHEN shipping = 0 THEN 'Grátis'
        WHEN shipping <= 15 THEN 'R$ 1-15'
        WHEN shipping <= 25 THEN 'R$ 15-25'
        WHEN shipping <= 40 THEN 'R$ 25-40'
        WHEN shipping <= 60 THEN 'R$ 40-60'
        ELSE 'R$ 60+'
      END as range_label,
      CASE
        WHEN shipping = 0 THEN 0
        WHEN shipping <= 15 THEN 1
        WHEN shipping <= 25 THEN 2
        WHEN shipping <= 40 THEN 3
        WHEN shipping <= 60 THEN 4
        ELSE 5
      END as sort_order,
      COUNT(*) as cnt
    FROM orders_base
    GROUP BY range_label, sort_order
    ORDER BY sort_order
  ),
  dist_json AS (
    SELECT jsonb_agg(
      jsonb_build_object(
        'range', range_label,
        'count', cnt,
        'pct', ROUND(((cnt::numeric / NULLIF((SELECT total_orders FROM global_metrics), 0)) * 100)::numeric, 1)
      )
    ) as val FROM dist
  ),
  -- Ticket ranges
  ticket_agg AS (
    SELECT
      CASE
        WHEN subtotal < 100 THEN 'R$ 0-100'
        WHEN subtotal < 200 THEN 'R$ 100-200'
        WHEN subtotal < 300 THEN 'R$ 200-300'
        WHEN subtotal < 500 THEN 'R$ 300-500'
        WHEN subtotal < 1000 THEN 'R$ 500-1K'
        ELSE 'R$ 1K+'
      END as label,
      CASE
        WHEN subtotal < 100 THEN 0
        WHEN subtotal < 200 THEN 100
        WHEN subtotal < 300 THEN 200
        WHEN subtotal < 500 THEN 300
        WHEN subtotal < 1000 THEN 500
        ELSE 1000
      END as min_val,
      COUNT(*) as orders,
      COUNT(*) FILTER (WHERE shipping = 0) as free_count,
      COALESCE(AVG(shipping), 0) as avg_shipping
    FROM orders_base
    GROUP BY label, min_val
    ORDER BY min_val
  ),
  ticket_json AS (
    SELECT jsonb_agg(
      jsonb_build_object(
        'label', label,
        'min', min_val,
        'orders', orders,
        'freeCount', free_count,
        'freePct', ROUND(((free_count::numeric / NULLIF(orders, 0)) * 100)::numeric, 1),
        'avgShipping', ROUND(avg_shipping::numeric, 2),
        'conversionProxy', free_count
      )
    ) as val FROM ticket_agg
  ),
  -- Simulation
  sim_thresholds AS (
    SELECT unnest(ARRAY[100, 150, 200, 250, 300, 350, 400, 500]) as threshold
  ),
  sim_data AS (
    SELECT
      st.threshold,
      gm.free_shipping_count as current_free_orders,
      COUNT(*) FILTER (WHERE ob.shipping > 0 AND ob.subtotal >= st.threshold) as new_free_orders,
      COALESCE(SUM(ob.shipping) FILTER (WHERE ob.shipping > 0 AND ob.subtotal >= st.threshold), 0) as additional_free_cost,
      COUNT(*) FILTER (WHERE ob.shipping > 0 AND ob.subtotal < st.threshold AND ob.subtotal >= st.threshold * 0.7) as near_threshold_count,
      AVG(st.threshold - ob.subtotal) FILTER (WHERE ob.shipping > 0 AND ob.subtotal < st.threshold AND ob.subtotal >= st.threshold * 0.7) as avg_gap,
      gm.total_orders,
      gm.free_shipping_count
    FROM sim_thresholds st
    CROSS JOIN orders_base ob
    CROSS JOIN global_metrics gm
    GROUP BY st.threshold, gm.free_shipping_count, gm.total_orders
  ),
  sim_json AS (
    SELECT jsonb_agg(
      jsonb_build_object(
        'threshold', threshold,
        'currentFreeOrders', current_free_orders,
        'newFreeOrders', new_free_orders,
        'additionalFreeCost', ROUND(additional_free_cost::numeric, 2),
        'potentialUpsell', ROUND((COALESCE(near_threshold_count, 0) * 0.15 * COALESCE(avg_gap, 0))::numeric, 2),
        'netImpact', ROUND(((COALESCE(near_threshold_count, 0) * 0.15 * COALESCE(avg_gap, 0)) - additional_free_cost)::numeric, 2),
        'newFreePct', ROUND((((current_free_orders + new_free_orders)::numeric / NULLIF(total_orders, 0)) * 100)::numeric, 1)
      )
      ORDER BY threshold
    ) as val FROM sim_data
  )
  SELECT jsonb_build_object(
    'metrics', jsonb_build_object(
      'totalOrders', gm.total_orders,
      'totalRevenue', ROUND(gm.total_revenue::numeric, 2),
      'totalShipping', ROUND(gm.total_shipping::numeric, 2),
      'avgShipping', ROUND((gm.total_shipping / NULLIF(gm.total_orders, 0))::numeric, 2),
      'avgShippingPaid', ROUND((gm.paid_shipping_total / NULLIF(gm.paid_shipping_count, 0))::numeric, 2),
      'freeShippingCount', gm.free_shipping_count,
      'freeShippingPct', ROUND(((gm.free_shipping_count::numeric / NULLIF(gm.total_orders, 0)) * 100)::numeric, 1),
      'shippingRevenueRatio', ROUND(((gm.total_shipping / NULLIF(gm.total_revenue, 0)) * 100)::numeric, 1),
      'avgTicketWithFreeShipping', ROUND((gm.free_revenue / NULLIF(gm.free_shipping_count, 0))::numeric, 2),
      'avgTicketWithPaidShipping', ROUND((gm.paid_revenue / NULLIF(gm.paid_shipping_count, 0))::numeric, 2)
    ),
    'prevMetrics', jsonb_build_object(
      'totalOrders', pm.total_orders,
      'totalRevenue', ROUND(pm.total_revenue::numeric, 2),
      'totalShipping', ROUND(pm.total_shipping::numeric, 2),
      'avgShippingPaid', ROUND((pm.paid_shipping_total / NULLIF(pm.paid_shipping_count, 0))::numeric, 2),
      'freeShippingPct', ROUND(((pm.free_shipping_count::numeric / NULLIF(pm.total_orders, 0)) * 100)::numeric, 1),
      'shippingRevenueRatio', ROUND(((pm.total_shipping / NULLIF(pm.total_revenue, 0)) * 100)::numeric, 1),
      'avgTicketWithFreeShipping', ROUND((pm.free_revenue / NULLIF(pm.free_shipping_count, 0))::numeric, 2),
      'avgTicketWithPaidShipping', ROUND((pm.paid_revenue / NULLIF(pm.paid_shipping_count, 0))::numeric, 2)
    ),
    'dailySeries', COALESCE(ds.val, '[]'::jsonb),
    'byState', COALESCE(bs.val, '[]'::jsonb),
    'distribution', COALESCE(d.val, '[]'::jsonb),
    'ticketRanges', COALESCE(t.val, '[]'::jsonb),
    'simulation', COALESCE(s.val, '[]'::jsonb)
  ) INTO v_result
  FROM global_metrics gm
  CROSS JOIN prev_metrics pm
  CROSS JOIN daily_json ds
  CROSS JOIN by_state_json bs
  CROSS JOIN dist_json d
  CROSS JOIN ticket_json t
  CROSS JOIN sim_json s;

  RETURN COALESCE(v_result, '{}'::jsonb);
END;
$function$;
