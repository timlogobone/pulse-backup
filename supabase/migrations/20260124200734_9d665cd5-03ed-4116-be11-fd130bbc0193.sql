-- Primeiro criar a função de updated_at se não existir
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Tabela para armazenar configurações de integrações por conta
CREATE TABLE public.account_integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL,
  provider TEXT NOT NULL, -- 'ga4', 'google_ads', 'meta_ads'
  status TEXT DEFAULT 'pending', -- 'pending', 'connected', 'error', 'syncing'
  credentials JSONB DEFAULT '{}', -- tokens OAuth (access_token, refresh_token)
  settings JSONB DEFAULT '{}', -- property_id, ad_account_id, customer_id, etc
  sync_from_date DATE, -- "Puxar dados desde..."
  last_sync_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(account_id, provider)
);

-- Tabela para mapeamento de UTMs para canais (GA4)
CREATE TABLE public.utm_channel_mappings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL,
  channel TEXT NOT NULL, -- 'facebook', 'google', 'email', 'vip_group', 'organic'
  match_type TEXT DEFAULT 'contains', -- 'equals', 'contains', 'regex'
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  priority INTEGER DEFAULT 0, -- maior prioridade = verificado primeiro
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Tabela para histórico de sincronizações
CREATE TABLE public.sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL,
  provider TEXT NOT NULL,
  status TEXT NOT NULL, -- 'success', 'error', 'partial'
  records_synced INTEGER DEFAULT 0,
  date_range JSONB, -- {from: '2026-01-01', to: '2026-01-24'}
  error_message TEXT,
  duration_ms INTEGER,
  triggered_by TEXT DEFAULT 'manual', -- 'manual', 'cron', 'initial'
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Índices para performance
CREATE INDEX idx_account_integrations_account ON public.account_integrations(account_id);
CREATE INDEX idx_account_integrations_provider ON public.account_integrations(provider);
CREATE INDEX idx_utm_channel_mappings_account ON public.utm_channel_mappings(account_id);
CREATE INDEX idx_sync_logs_account ON public.sync_logs(account_id);
CREATE INDEX idx_sync_logs_created ON public.sync_logs(created_at DESC);

-- Enable RLS
ALTER TABLE public.account_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.utm_channel_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies para account_integrations
CREATE POLICY "Account members can read integrations"
ON public.account_integrations FOR SELECT
USING (can_access_account(account_id));

CREATE POLICY "Account members can manage integrations"
ON public.account_integrations FOR ALL
USING (can_access_account(account_id));

-- RLS Policies para utm_channel_mappings
CREATE POLICY "Account members can read utm mappings"
ON public.utm_channel_mappings FOR SELECT
USING (can_access_account(account_id));

CREATE POLICY "Account members can manage utm mappings"
ON public.utm_channel_mappings FOR ALL
USING (can_access_account(account_id));

-- RLS Policies para sync_logs
CREATE POLICY "Account members can read sync logs"
ON public.sync_logs FOR SELECT
USING (can_access_account(account_id));

CREATE POLICY "Account members can insert sync logs"
ON public.sync_logs FOR INSERT
WITH CHECK (can_access_account(account_id));

-- Trigger para updated_at
CREATE TRIGGER update_account_integrations_updated_at
BEFORE UPDATE ON public.account_integrations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();