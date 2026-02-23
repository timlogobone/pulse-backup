ALTER TABLE public.meta_ad_insights 
ADD COLUMN IF NOT EXISTS effective_status text DEFAULT NULL;

COMMENT ON COLUMN public.meta_ad_insights.effective_status IS 'Meta API effective_status at last sync (ACTIVE, PAUSED, etc). ACTIVE means campaign+adset+ad all active.';