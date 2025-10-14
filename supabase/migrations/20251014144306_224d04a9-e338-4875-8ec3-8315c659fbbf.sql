-- Add product name and audit trail columns to sim_cards table
ALTER TABLE public.sim_cards 
  ADD COLUMN IF NOT EXISTS item_name TEXT,
  ADD COLUMN IF NOT EXISTS registered_by UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS registered_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  ADD COLUMN IF NOT EXISTS sold_by UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS sold_at TIMESTAMP WITH TIME ZONE;

-- Add unique constraint on barcode to prevent duplicates
ALTER TABLE public.sim_cards 
  ADD CONSTRAINT unique_sim_barcode UNIQUE (barcode);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_sim_cards_barcode ON public.sim_cards(barcode);

COMMENT ON COLUMN public.sim_cards.item_name IS 'Product name/description for the SIM card';
COMMENT ON COLUMN public.sim_cards.registered_by IS 'User who registered this SIM card';
COMMENT ON COLUMN public.sim_cards.registered_at IS 'When this SIM card was registered';
COMMENT ON COLUMN public.sim_cards.sold_by IS 'User who sold this SIM card';
COMMENT ON COLUMN public.sim_cards.sold_at IS 'When this SIM card was sold';