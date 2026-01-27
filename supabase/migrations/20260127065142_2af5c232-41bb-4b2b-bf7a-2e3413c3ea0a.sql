-- Add new channel columns to kpi_daily for WhatsApp, Email, and Social sessions
ALTER TABLE public.kpi_daily 
ADD COLUMN IF NOT EXISTS sessions_whatsapp BIGINT DEFAULT 0,
ADD COLUMN IF NOT EXISTS sessions_email BIGINT DEFAULT 0,
ADD COLUMN IF NOT EXISTS sessions_social BIGINT DEFAULT 0;