
-- Add logo_url column to ecommerce_accounts
ALTER TABLE public.ecommerce_accounts ADD COLUMN logo_url text;

-- Create storage bucket for account logos
INSERT INTO storage.buckets (id, name, public) VALUES ('account-logos', 'account-logos', true);

-- Allow authenticated users to upload logos
CREATE POLICY "Authenticated users can upload logos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'account-logos' AND auth.uid() IS NOT NULL);

-- Allow public read access
CREATE POLICY "Public can view logos"
ON storage.objects FOR SELECT
USING (bucket_id = 'account-logos');

-- Allow authenticated users to update their logos
CREATE POLICY "Authenticated users can update logos"
ON storage.objects FOR UPDATE
USING (bucket_id = 'account-logos' AND auth.uid() IS NOT NULL);

-- Allow authenticated users to delete their logos
CREATE POLICY "Authenticated users can delete logos"
ON storage.objects FOR DELETE
USING (bucket_id = 'account-logos' AND auth.uid() IS NOT NULL);
