-- Create table for Meta Ads creative performance data
CREATE TABLE public.meta_ad_insights (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE,
  ad_id TEXT NOT NULL,
  ad_name TEXT,
  adset_id TEXT,
  adset_name TEXT,
  campaign_id TEXT,
  campaign_name TEXT,
  date DATE NOT NULL,
  format TEXT,
  template_tag TEXT,
  thumbnail_url TEXT,
  spend NUMERIC DEFAULT 0,
  impressions BIGINT DEFAULT 0,
  clicks BIGINT DEFAULT 0,
  link_clicks BIGINT DEFAULT 0,
  landing_page_views BIGINT DEFAULT 0,
  purchases INTEGER DEFAULT 0,
  revenue NUMERIC DEFAULT 0,
  reach BIGINT DEFAULT 0,
  video_plays BIGINT DEFAULT 0,
  video_plays_3s BIGINT DEFAULT 0,
  thruplays BIGINT DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX idx_meta_ad_insights_account_date ON public.meta_ad_insights(account_id, date);
CREATE INDEX idx_meta_ad_insights_ad_date ON public.meta_ad_insights(ad_id, date);
CREATE INDEX idx_meta_ad_insights_campaign ON public.meta_ad_insights(account_id, campaign_id);

-- Add unique constraint to prevent duplicate entries
ALTER TABLE public.meta_ad_insights ADD CONSTRAINT meta_ad_insights_unique UNIQUE (account_id, ad_id, date);

-- Enable Row Level Security
ALTER TABLE public.meta_ad_insights ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Account members can read meta ad insights"
ON public.meta_ad_insights
FOR SELECT
USING (can_access_account(account_id));

CREATE POLICY "Account members can manage meta ad insights"
ON public.meta_ad_insights
FOR ALL
USING (can_access_account(account_id));