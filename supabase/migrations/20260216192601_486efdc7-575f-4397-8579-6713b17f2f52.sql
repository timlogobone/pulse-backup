-- Reduce process-sync-queue from every 1 minute to every 5 minutes
-- This alone saves ~1,150 edge function calls per day
SELECT cron.alter_job(
  7, -- jobid for process-sync-queue-every-1min
  schedule := '*/5 * * * *'
);

-- Reduce sync-cron-universal from every 15 minutes to every 30 minutes
-- The auto_sync_frequency=60 already throttles individual integrations,
-- but reducing the orchestrator further saves cold starts
SELECT cron.alter_job(
  5, -- jobid for sync-universal-all
  schedule := '*/30 * * * *'
);

-- Also update default auto_sync_frequency for new integrations
ALTER TABLE account_integrations ALTER COLUMN auto_sync_frequency SET DEFAULT 60;