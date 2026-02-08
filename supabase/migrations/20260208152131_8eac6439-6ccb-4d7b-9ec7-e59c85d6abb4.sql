-- ============================================
-- PAYMENT FEE RULES TABLE
-- Stores configurable fee rules per account/gateway/method
-- ============================================

-- Create enum for absorption mode
CREATE TYPE public.fee_absorption_mode AS ENUM (
  'customer_pays',
  'merchant_absorbs',
  'hybrid'
);

-- Create the payment_fee_rules table
CREATE TABLE public.payment_fee_rules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  account_id UUID NOT NULL,
  
  -- Payment identification
  payment_method TEXT NOT NULL, -- 'pix', 'credit_card', 'boleto', 'other'
  gateway TEXT, -- 'PagHiper', 'PayPal V2', 'Appmax', 'Pagar.me V5', 'Mercado Pago', NULL for default
  
  -- Fee structure
  fixed_fee_cents INTEGER DEFAULT 0, -- Fixed fee in cents (e.g., R$ 0.39 = 39)
  base_percent NUMERIC(5,2) DEFAULT 0, -- Base percentage (e.g., 3.49)
  
  -- Installment-specific rates (JSON: {"1": 3.49, "2": 4.49, "3": 5.49, ...})
  installments_percent_json JSONB DEFAULT '{}',
  
  -- Absorption configuration
  absorption_mode fee_absorption_mode DEFAULT 'merchant_absorbs',
  
  -- Hybrid rule (e.g., {"merchant_until": 3, "customer_above": 3})
  hybrid_rule_json JSONB DEFAULT '{}',
  
  -- Status
  is_active BOOLEAN DEFAULT true,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create unique constraint for account + method + gateway combination
CREATE UNIQUE INDEX idx_payment_fee_rules_unique 
ON public.payment_fee_rules (account_id, payment_method, COALESCE(gateway, ''));

-- Create index for faster lookups
CREATE INDEX idx_payment_fee_rules_account ON public.payment_fee_rules (account_id);

-- Enable RLS
ALTER TABLE public.payment_fee_rules ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Account members can read fee rules"
ON public.payment_fee_rules
FOR SELECT
USING (can_access_account(account_id));

CREATE POLICY "Account members can manage fee rules"
ON public.payment_fee_rules
FOR ALL
USING (can_access_account(account_id));

-- Trigger for updated_at
CREATE TRIGGER update_payment_fee_rules_updated_at
BEFORE UPDATE ON public.payment_fee_rules
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- INSERT DEFAULT FEE RULES (common Brazilian gateways)
-- These are ESTIMATES - users should configure their actual rates
-- ============================================

-- Note: We'll insert defaults when a user first accesses the fees page
-- via the application layer, not in this migration