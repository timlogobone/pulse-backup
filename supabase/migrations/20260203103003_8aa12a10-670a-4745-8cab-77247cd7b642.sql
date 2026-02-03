-- Add new columns to kpi_daily for products count and coupon tracking
ALTER TABLE public.kpi_daily 
ADD COLUMN IF NOT EXISTS products_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS orders_with_coupon INTEGER DEFAULT 0;