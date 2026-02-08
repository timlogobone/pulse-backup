-- Create table for saved filters
CREATE TABLE public.user_saved_filters (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  filter_key TEXT NOT NULL, -- e.g., 'regional_ads', 'creative_radar', etc.
  name TEXT NOT NULL,
  rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create unique constraint to prevent duplicate filter names per user/account/key
CREATE UNIQUE INDEX idx_user_saved_filters_unique 
ON public.user_saved_filters (account_id, user_id, filter_key, name);

-- Create index for faster lookups
CREATE INDEX idx_user_saved_filters_lookup 
ON public.user_saved_filters (account_id, user_id, filter_key);

-- Enable RLS
ALTER TABLE public.user_saved_filters ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own saved filters
CREATE POLICY "Users can view own saved filters"
ON public.user_saved_filters
FOR SELECT
USING (
  user_id IN (
    SELECT id FROM public.app_users WHERE auth_user_id = auth.uid()
  )
);

-- Policy: Users can create their own saved filters
CREATE POLICY "Users can create own saved filters"
ON public.user_saved_filters
FOR INSERT
WITH CHECK (
  user_id IN (
    SELECT id FROM public.app_users WHERE auth_user_id = auth.uid()
  )
);

-- Policy: Users can update their own saved filters
CREATE POLICY "Users can update own saved filters"
ON public.user_saved_filters
FOR UPDATE
USING (
  user_id IN (
    SELECT id FROM public.app_users WHERE auth_user_id = auth.uid()
  )
);

-- Policy: Users can delete their own saved filters
CREATE POLICY "Users can delete own saved filters"
ON public.user_saved_filters
FOR DELETE
USING (
  user_id IN (
    SELECT id FROM public.app_users WHERE auth_user_id = auth.uid()
  )
);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_user_saved_filters_updated_at
BEFORE UPDATE ON public.user_saved_filters
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();