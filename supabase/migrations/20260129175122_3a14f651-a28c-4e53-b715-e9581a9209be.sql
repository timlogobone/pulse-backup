-- Add column for video source URL
ALTER TABLE meta_ad_insights 
ADD COLUMN IF NOT EXISTS video_source_url text;