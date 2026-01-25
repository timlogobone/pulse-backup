-- Add new columns for backfill tracking
ALTER TABLE account_integrations 
ADD COLUMN IF NOT EXISTS initial_sync_complete boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS last_backfill_date date,
ADD COLUMN IF NOT EXISTS incremental_sync_days integer DEFAULT 3;

-- Add comment for documentation
COMMENT ON COLUMN account_integrations.initial_sync_complete IS 'true when full historical sync is complete';
COMMENT ON COLUMN account_integrations.last_backfill_date IS 'Last date up to which backfill has been processed';
COMMENT ON COLUMN account_integrations.incremental_sync_days IS 'Number of days to sync in incremental mode (default 3)';