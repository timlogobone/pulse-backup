-- Add column for customer surcharge percentage (e.g., 10% installment fee charged to customer)
ALTER TABLE public.payment_fee_rules
ADD COLUMN IF NOT EXISTS customer_surcharge_percent numeric DEFAULT 0;

COMMENT ON COLUMN public.payment_fee_rules.customer_surcharge_percent IS 'Percentage charged to customer for installments (e.g., 10% for Criare). Used in hybrid/customer_pays modes.';