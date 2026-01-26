-- Add new columns for GA4 metrics to kpi_daily
ALTER TABLE kpi_daily ADD COLUMN IF NOT EXISTS users bigint DEFAULT 0;
ALTER TABLE kpi_daily ADD COLUMN IF NOT EXISTS new_users bigint DEFAULT 0;
ALTER TABLE kpi_daily ADD COLUMN IF NOT EXISTS bounce_rate numeric DEFAULT 0;
ALTER TABLE kpi_daily ADD COLUMN IF NOT EXISTS avg_session_duration numeric DEFAULT 0;
ALTER TABLE kpi_daily ADD COLUMN IF NOT EXISTS sessions_direct bigint DEFAULT 0;