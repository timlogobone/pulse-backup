-- Tabela para armazenar pedidos individuais para conferência
CREATE TABLE public.ecommerce_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL,
  
  -- Identificação
  external_id TEXT NOT NULL,
  order_number TEXT,
  
  -- Datas
  order_date TIMESTAMPTZ NOT NULL,
  
  -- Status
  status TEXT NOT NULL DEFAULT '',
  status_raw TEXT,
  is_paid BOOLEAN DEFAULT FALSE,
  
  -- Valores financeiros
  total NUMERIC DEFAULT 0,
  subtotal NUMERIC DEFAULT 0,
  shipping NUMERIC DEFAULT 0,
  discount NUMERIC DEFAULT 0,
  
  -- Dados do cliente (opcional, para conferência)
  customer_name TEXT,
  customer_email TEXT,
  
  -- Metadata
  provider TEXT DEFAULT 'wbuy',
  raw_data JSONB,
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  UNIQUE(account_id, provider, external_id)
);

-- RLS
ALTER TABLE public.ecommerce_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Account members can read orders"
  ON public.ecommerce_orders FOR SELECT
  USING (can_access_account(account_id));

CREATE POLICY "Account members can manage orders"
  ON public.ecommerce_orders FOR ALL
  USING (can_access_account(account_id));

-- Índices para performance
CREATE INDEX idx_orders_account_date ON public.ecommerce_orders(account_id, order_date DESC);
CREATE INDEX idx_orders_status ON public.ecommerce_orders(account_id, is_paid);
CREATE INDEX idx_orders_external_id ON public.ecommerce_orders(account_id, provider, external_id);