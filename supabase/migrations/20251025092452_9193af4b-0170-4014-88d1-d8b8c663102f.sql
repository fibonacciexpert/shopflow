-- Add airtime to product_type enum
ALTER TYPE product_type ADD VALUE IF NOT EXISTS 'airtime';

-- Add network_provider and denomination columns to product_master_catalog for airtime products
ALTER TABLE public.product_master_catalog 
ADD COLUMN IF NOT EXISTS network_provider text,
ADD COLUMN IF NOT EXISTS denomination numeric;

-- Add comment for clarity
COMMENT ON COLUMN public.product_master_catalog.network_provider IS 'Network provider for airtime products (e.g., Safaricom, Airtel, Telkom)';
COMMENT ON COLUMN public.product_master_catalog.denomination IS 'Airtime denomination value (e.g., 10, 20, 50, 100, 500)';