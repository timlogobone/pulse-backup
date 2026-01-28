-- Create table for Instagram monthly check-in data
CREATE TABLE public.social_instagram_monthly (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL CHECK (month >= 1 AND month <= 12),
  reach BIGINT DEFAULT 0,
  profile_visits BIGINT DEFAULT 0,
  link_clicks BIGINT DEFAULT 0,
  new_followers BIGINT DEFAULT 0,
  lost_followers BIGINT DEFAULT 0,
  boost_spend NUMERIC DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (account_id, year, month)
);

-- Enable Row Level Security
ALTER TABLE public.social_instagram_monthly ENABLE ROW LEVEL SECURITY;

-- Create RLS policies using the existing can_access_account function
CREATE POLICY "Account members can read social instagram data"
ON public.social_instagram_monthly
FOR SELECT
USING (public.can_access_account(account_id));

CREATE POLICY "Account members can manage social instagram data"
ON public.social_instagram_monthly
FOR ALL
USING (public.can_access_account(account_id));

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_social_instagram_monthly_updated_at
BEFORE UPDATE ON public.social_instagram_monthly
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for faster queries
CREATE INDEX idx_social_instagram_monthly_account_year 
ON public.social_instagram_monthly(account_id, year);