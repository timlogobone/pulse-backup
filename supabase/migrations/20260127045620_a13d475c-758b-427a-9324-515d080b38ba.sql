-- Create utm_discovered table for storing discovered UTM combinations from GA4 sync
CREATE TABLE public.utm_discovered (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES ecommerce_accounts(id) ON DELETE CASCADE,
  utm_source TEXT,
  utm_medium TEXT,
  sessions_count BIGINT DEFAULT 0,
  first_seen_at DATE,
  last_seen_at DATE,
  assigned_channel TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(account_id, utm_source, utm_medium)
);

-- Enable RLS on utm_discovered
ALTER TABLE public.utm_discovered ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for utm_discovered
CREATE POLICY "Account members can read utm_discovered" 
ON public.utm_discovered 
FOR SELECT 
USING (can_access_account(account_id));

CREATE POLICY "Account members can manage utm_discovered" 
ON public.utm_discovered 
FOR ALL 
USING (can_access_account(account_id));

-- Add category column to utm_channel_mappings for aggregation
ALTER TABLE public.utm_channel_mappings 
ADD COLUMN category TEXT DEFAULT 'media';

-- Create index for faster lookups
CREATE INDEX idx_utm_discovered_account_sessions 
ON public.utm_discovered(account_id, sessions_count DESC);