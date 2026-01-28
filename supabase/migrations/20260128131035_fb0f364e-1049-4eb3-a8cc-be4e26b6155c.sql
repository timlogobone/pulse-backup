-- Add impressions and breakdown columns to social_instagram_monthly
ALTER TABLE public.social_instagram_monthly 
ADD COLUMN IF NOT EXISTS impressions BIGINT DEFAULT 0,
ADD COLUMN IF NOT EXISTS reach_followers BIGINT DEFAULT 0,
ADD COLUMN IF NOT EXISTS reach_non_followers BIGINT DEFAULT 0,
ADD COLUMN IF NOT EXISTS interactions_followers BIGINT DEFAULT 0,
ADD COLUMN IF NOT EXISTS interactions_non_followers BIGINT DEFAULT 0;

-- Add impressions column to social_instagram_daily
ALTER TABLE public.social_instagram_daily
ADD COLUMN IF NOT EXISTS impressions BIGINT DEFAULT 0;