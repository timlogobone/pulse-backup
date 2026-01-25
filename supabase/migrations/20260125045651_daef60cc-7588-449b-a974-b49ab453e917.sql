-- Add sync_progress field to account_integrations for real-time progress updates
ALTER TABLE public.account_integrations 
ADD COLUMN IF NOT EXISTS sync_progress jsonb DEFAULT NULL;

-- This field will store progress like:
-- { "current_page": 2, "total_orders": 150, "status_message": "Buscando página 2..." }