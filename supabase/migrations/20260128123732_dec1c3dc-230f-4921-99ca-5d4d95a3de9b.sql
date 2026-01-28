-- Create table for daily Instagram data snapshots
CREATE TABLE public.social_instagram_daily (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  total_followers BIGINT DEFAULT 0,
  new_followers BIGINT DEFAULT 0,
  lost_followers BIGINT DEFAULT 0,
  reach BIGINT DEFAULT 0,
  total_interactions BIGINT DEFAULT 0,
  avg_likes NUMERIC DEFAULT 0,
  avg_comments NUMERIC DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(account_id, date)
);

-- Enable Row Level Security
ALTER TABLE public.social_instagram_daily ENABLE ROW LEVEL SECURITY;

-- Create RLS policies using can_access_account()
CREATE POLICY "Account members can read daily instagram data"
ON public.social_instagram_daily
FOR SELECT
USING (can_access_account(account_id));

CREATE POLICY "Account members can manage daily instagram data"
ON public.social_instagram_daily
FOR ALL
USING (can_access_account(account_id));

-- Add new columns to existing monthly table for daily averages
ALTER TABLE public.social_instagram_monthly 
ADD COLUMN IF NOT EXISTS avg_likes_daily NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS avg_comments_daily NUMERIC DEFAULT 0;