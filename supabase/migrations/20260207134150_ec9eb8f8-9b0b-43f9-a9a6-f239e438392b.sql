-- Tabela para armazenar dados REAIS de investimento por região/estado
-- Os dados vêm diretamente das APIs do Meta e Google Ads com breakdown geográfico

CREATE TABLE public.ads_spend_by_region (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL,
  date DATE NOT NULL,
  region TEXT NOT NULL, -- UF: SP, RJ, MG, etc.
  provider TEXT NOT NULL, -- 'meta_ads', 'google_ads', 'tiktok_ads'
  
  -- Métricas de investimento reais da plataforma
  spend NUMERIC DEFAULT 0,
  impressions BIGINT DEFAULT 0,
  clicks BIGINT DEFAULT 0,
  reach BIGINT DEFAULT 0,
  conversions BIGINT DEFAULT 0,
  conversion_value NUMERIC DEFAULT 0,
  
  created_at TIMESTAMPTZ DEFAULT now(),
  
  -- Constraint para evitar duplicatas
  UNIQUE(account_id, date, region, provider)
);

-- Índices para performance de queries
CREATE INDEX idx_ads_spend_region_account_date 
  ON ads_spend_by_region(account_id, date);
CREATE INDEX idx_ads_spend_region_provider 
  ON ads_spend_by_region(account_id, provider);
CREATE INDEX idx_ads_spend_region_composite
  ON ads_spend_by_region(account_id, date, provider);

-- Enable RLS
ALTER TABLE ads_spend_by_region ENABLE ROW LEVEL SECURITY;

-- Policy: Account members can read their ads spend by region
CREATE POLICY "Account members can read ads spend by region"
  ON ads_spend_by_region
  FOR SELECT
  USING (can_access_account(account_id));

-- Policy: Account members can manage ads spend by region (for sync functions)
CREATE POLICY "Account members can manage ads spend by region"
  ON ads_spend_by_region
  FOR ALL
  USING (can_access_account(account_id));

-- Add comment for documentation
COMMENT ON TABLE ads_spend_by_region IS 'Dados reais de investimento por estado/região, coletados diretamente das APIs de anúncios (Meta, Google, TikTok) com breakdown geográfico';