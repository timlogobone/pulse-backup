-- Add investment subcategories to plan_month_drivers
ALTER TABLE plan_month_drivers 
ADD COLUMN IF NOT EXISTS spend_grupos NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS spend_impulso NUMERIC DEFAULT 0;