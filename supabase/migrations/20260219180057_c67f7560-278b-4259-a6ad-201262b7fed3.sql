CREATE OR REPLACE FUNCTION get_product_views_aggregated(
  p_account_id uuid, p_date_from date, p_date_to date
) RETURNS TABLE(item_name text, total_views bigint) AS $$
  SELECT item_name, SUM(view_item)::bigint as total_views
  FROM public.kpi_daily_by_product
  WHERE account_id = p_account_id
    AND date >= p_date_from AND date <= p_date_to
    AND item_name IS NOT NULL
  GROUP BY item_name
$$ LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public;