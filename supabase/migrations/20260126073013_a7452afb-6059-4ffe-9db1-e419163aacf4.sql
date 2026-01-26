-- Create table for regional session data from GA4
CREATE TABLE public.kpi_daily_by_region (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  region TEXT NOT NULL,
  country TEXT DEFAULT 'BR',
  sessions BIGINT DEFAULT 0,
  users BIGINT DEFAULT 0,
  new_users BIGINT DEFAULT 0,
  page_views BIGINT DEFAULT 0,
  add_to_cart BIGINT DEFAULT 0,
  initiate_checkout BIGINT DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  UNIQUE (account_id, date, region)
);

-- Enable Row Level Security
ALTER TABLE public.kpi_daily_by_region ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Account members can read regional kpi"
  ON public.kpi_daily_by_region
  FOR SELECT
  USING (can_access_account(account_id));

CREATE POLICY "Account members can manage regional kpi"
  ON public.kpi_daily_by_region
  FOR ALL
  USING (can_access_account(account_id));

-- Create index for faster queries
CREATE INDEX idx_kpi_daily_by_region_account_date 
  ON public.kpi_daily_by_region (account_id, date);

CREATE INDEX idx_kpi_daily_by_region_region 
  ON public.kpi_daily_by_region (region);