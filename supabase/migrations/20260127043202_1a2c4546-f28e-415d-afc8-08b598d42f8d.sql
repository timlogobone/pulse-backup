-- Add segment column to ecommerce_accounts
ALTER TABLE public.ecommerce_accounts 
ADD COLUMN segment TEXT DEFAULT 'fashion';