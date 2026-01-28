-- Adicionar colunas para métricas adicionais do Instagram
ALTER TABLE social_instagram_monthly 
ADD COLUMN IF NOT EXISTS total_followers bigint DEFAULT 0,
ADD COLUMN IF NOT EXISTS avg_likes integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS avg_comments integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS total_interactions bigint DEFAULT 0;