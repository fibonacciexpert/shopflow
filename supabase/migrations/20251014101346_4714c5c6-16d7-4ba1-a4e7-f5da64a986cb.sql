-- Add master_product_id column to phones table
ALTER TABLE public.phones 
ADD COLUMN master_product_id uuid REFERENCES public.product_master_catalog(id);

-- Add master_product_id column to sim_cards table  
ALTER TABLE public.sim_cards 
ADD COLUMN master_product_id uuid REFERENCES public.product_master_catalog(id);

-- Add indexes for performance
CREATE INDEX idx_phones_master_product_id ON public.phones(master_product_id);
CREATE INDEX idx_sim_cards_master_product_id ON public.sim_cards(master_product_id);