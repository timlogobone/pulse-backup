-- Add new fields to kpi_daily for e-commerce integration
ALTER TABLE public.kpi_daily 
ADD COLUMN IF NOT EXISTS revenue_products numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS shipping_cost numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS discount_amount numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS orders_captured integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS orders_invoiced integer DEFAULT 0;

-- Add comment for documentation
COMMENT ON COLUMN public.kpi_daily.revenue_products IS 'Sum of product values (excluding shipping)';
COMMENT ON COLUMN public.kpi_daily.shipping_cost IS 'Total shipping cost';
COMMENT ON COLUMN public.kpi_daily.discount_amount IS 'Total discounts applied (coupons)';
COMMENT ON COLUMN public.kpi_daily.orders_captured IS 'Count of paid orders';
COMMENT ON COLUMN public.kpi_daily.orders_invoiced IS 'Count of invoiced orders';