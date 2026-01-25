-- Add TikTok Ads columns to kpi_daily table
ALTER TABLE public.kpi_daily 
ADD COLUMN IF NOT EXISTS spend_tiktok numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS sessions_tiktok bigint DEFAULT 0;