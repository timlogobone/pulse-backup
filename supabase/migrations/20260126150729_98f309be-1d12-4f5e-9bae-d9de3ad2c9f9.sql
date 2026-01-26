-- Create table for GA4 product-level metrics (Enhanced Ecommerce)
CREATE TABLE public.kpi_daily_by_product (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  item_id TEXT NOT NULL,
  item_name TEXT,
  item_category TEXT,
  view_item INTEGER DEFAULT 0,
  add_to_cart INTEGER DEFAULT 0,
  begin_checkout INTEGER DEFAULT 0,
  purchase INTEGER DEFAULT 0,
  revenue NUMERIC DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(account_id, date, item_id)
);

-- Enable RLS
ALTER TABLE public.kpi_daily_by_product ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Account members can read product kpi"
ON public.kpi_daily_by_product
FOR SELECT
USING (can_access_account(account_id));

CREATE POLICY "Account members can manage product kpi"
ON public.kpi_daily_by_product
FOR ALL
USING (can_access_account(account_id));

-- Create index for performance
CREATE INDEX idx_kpi_daily_by_product_account_date ON public.kpi_daily_by_product(account_id, date);
CREATE INDEX idx_kpi_daily_by_product_item ON public.kpi_daily_by_product(account_id, item_id);