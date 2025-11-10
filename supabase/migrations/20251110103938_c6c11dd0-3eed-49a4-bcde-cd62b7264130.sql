-- Add is_test_shop column to shops table
ALTER TABLE public.shops
ADD COLUMN is_test_shop BOOLEAN DEFAULT false NOT NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.shops.is_test_shop IS 'Marks shops used for testing. Test shop data can be filtered from production reports.';