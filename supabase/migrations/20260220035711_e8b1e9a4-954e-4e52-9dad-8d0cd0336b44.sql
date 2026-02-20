
-- Add clicks and impressions columns for Google Ads data
ALTER TABLE public.kpi_daily ADD COLUMN IF NOT EXISTS clicks_google bigint DEFAULT 0;
ALTER TABLE public.kpi_daily ADD COLUMN IF NOT EXISTS impressions_google bigint DEFAULT 0;
