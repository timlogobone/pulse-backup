-- Tabela para alocação de investimento por canal
CREATE TABLE public.channel_investment_allocation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  meta_pct NUMERIC DEFAULT 0,
  google_pct NUMERIC DEFAULT 0,
  tiktok_pct NUMERIC DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(account_id, year, month)
);

-- Tabela para planejamento de orçamento por campanha
CREATE TABLE public.campaign_budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  group_name TEXT NOT NULL DEFAULT '',
  platform TEXT NOT NULL CHECK (platform IN ('meta', 'google', 'tiktok')),
  budget NUMERIC DEFAULT 0,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.channel_investment_allocation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_budgets ENABLE ROW LEVEL SECURITY;

-- RLS policies for channel_investment_allocation
CREATE POLICY "Account members can read channel allocation"
ON public.channel_investment_allocation
FOR SELECT
USING (public.can_access_account(account_id));

CREATE POLICY "Account members can manage channel allocation"
ON public.channel_investment_allocation
FOR ALL
USING (public.can_access_account(account_id));

-- RLS policies for campaign_budgets
CREATE POLICY "Account members can read campaign budgets"
ON public.campaign_budgets
FOR SELECT
USING (public.can_access_account(account_id));

CREATE POLICY "Account members can manage campaign budgets"
ON public.campaign_budgets
FOR ALL
USING (public.can_access_account(account_id));

-- Triggers for updated_at
CREATE TRIGGER update_channel_investment_allocation_updated_at
BEFORE UPDATE ON public.channel_investment_allocation
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_campaign_budgets_updated_at
BEFORE UPDATE ON public.campaign_budgets
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();