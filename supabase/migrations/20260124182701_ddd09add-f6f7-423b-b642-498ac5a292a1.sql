-- Create table for monthly drivers (editable planning inputs per month)
CREATE TABLE public.plan_month_drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  -- Editable drivers
  retention_rate NUMERIC,
  approval_rate NUMERIC,
  conv_rate NUMERIC,
  ticket NUMERIC,
  cps_media NUMERIC,
  spend_media NUMERIC,
  sessions_organic INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(account_id, year, month)
);

-- Enable RLS
ALTER TABLE public.plan_month_drivers ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Account members can read month drivers"
ON public.plan_month_drivers FOR SELECT
USING (can_access_account(account_id));

CREATE POLICY "Account members can manage month drivers"
ON public.plan_month_drivers FOR ALL
USING (can_access_account(account_id));