-- Create table for manual monthly KPI data
CREATE TABLE public.kpi_monthly_manual (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  retention_rate NUMERIC,
  orders_pending INTEGER,
  revenue_pending NUMERIC,
  notes TEXT,
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(account_id, year, month)
);

-- Enable RLS
ALTER TABLE public.kpi_monthly_manual ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Account members can read manual kpi"
  ON public.kpi_monthly_manual
  FOR SELECT
  USING (can_access_account(account_id));

CREATE POLICY "Account members can manage manual kpi"
  ON public.kpi_monthly_manual
  FOR ALL
  USING (can_access_account(account_id));

-- Trigger for updated_at
CREATE TRIGGER update_kpi_monthly_manual_updated_at
  BEFORE UPDATE ON public.kpi_monthly_manual
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();